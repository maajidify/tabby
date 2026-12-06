// Run on the broadcaster host with a separate protected state directory.
import {readFileSync,mkdirSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createPublicClient,http,keccak256,verifyTypedData} from 'viem';
import type {Hex} from 'viem';
import {privateKeyToAccount} from 'viem/accounts';
import {sepolia} from 'viem/chains';
import {account} from '../chain/uniswap.ts';
import {authorization,confirmedPayment,feeCeiling,gasLimit,priorityCeiling,readOwner,recheck,relayAddress,same} from '../chain/payment.ts';
import {Purchases} from '../agent/purchase.ts';
import {settle} from '../chain/settle.ts';

const sleep=(ms:number)=>new Promise(r=>setTimeout(r,ms));
function credential(path:string){
  if(!path||!statSync(path).isFile()||(statSync(path).mode&0o077))throw Error('Credentials require an owner-only file');
  return readFileSync(path,'utf8').trim();
}
export async function run(env=process.env,request=fetch){
  process.umask(0o077);
  const base=new URL(env.TABBY_URL!);
  if(base.protocol!=='https:'||base.username||base.password||base.pathname!=='/')throw Error('Expected HTTPS Tabby origin');
  const key=credential(env.BROADCASTER_KEY_FILE!);
  const signer=privateKeyToAccount(key as Hex);
  if(!same(signer.address,relayAddress))throw Error('Unexpected broadcaster');
  const token=credential(env.RELAY_TOKEN_FILE!);
  if(!/^[0-9a-f]{64}$/.test(token))throw Error('Invalid relay credential');
  const root=env.RELAY_STATE_DIR!;
  mkdirSync(root,{recursive:true,mode:0o700});
  if(statSync(root).mode&0o077)throw Error('Use a private relay state directory');
  const book=new Purchases(join(root,'relay.sqlite3'));
  book.db.exec('CREATE TABLE IF NOT EXISTS envelopes (invoice TEXT PRIMARY KEY, raw TEXT NOT NULL, nonce INTEGER NOT NULL UNIQUE)');
  const rpc=env.RPC_URL||'https://ethereum-sepolia-rpc.publicnode.com';
  const transport=http(rpc,{fetchFn:request,retryCount:0,timeout:20000});
  const c=createPublicClient({chain:sepolia,transport,ccipRead:false});
  const until=env.STOP_AT?Date.parse(env.STOP_AT):Infinity;
  if(Number.isNaN(until))throw Error('Invalid stop time');
  async function service(body:object){
    const response=await request(new URL('/api/payment/relay',base),{method:'POST',redirect:'error',
      headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(20000)});
    if(!response.ok)throw Error('Relay API unavailable');
    return response.json();
  }

  async function processRow(row){
    const {job,invoice}=JSON.parse(row.terms);
    if(!job||!invoice||row.job!==job.id||row.invoice!==invoice.id)throw Error('Invalid stored terms');
    const publish=(state:string,detail:string,hash?:string)=>service({action:'update',ticket:row.ticket,state,detail,hash});
    const submit=(hash:Hex)=>publish('submitted','Transaction submitted to Sepolia.',hash);
    let stored=book.db.prepare('SELECT raw FROM envelopes WHERE invoice=?').get(invoice.id);
    const rawHash=stored?keccak256(stored.raw as Hex):undefined;
    if(row.hash&&rawHash&&row.hash!==rawHash)throw Error('Stored hash conflict');
    if(row.reserved_hash && rawHash && row.reserved_hash!==rawHash)throw Error('Different envelope already reserved');
    const known=row.hash||row.reserved_hash||rawHash;
    // Reconcile even after the invoice expires. Never select a new nonce on an ambiguous send.
    if(known){
      let receipt;
      try{receipt=await c.getTransactionReceipt({hash:known});}
      catch(e){if(e.name!=='TransactionReceiptNotFoundError')throw e;}
      if(receipt){
        if(row.state==='queued')await submit(known);
        if(receipt.status==='reverted'){await publish('failed','Governed transaction reverted.',known);return;}
        let proof;
        try{proof=await confirmedPayment(c,known,invoice);}
        catch(e){if(e.message!=='Settlement lacks the invoice USDC transfer')throw e;
          await publish('failed','Receipt lacks the required USDC transfer.',known);return;}

        await publish('verified','Canonical USDC transfer verified in block '+proof.block+'.',known);return;
      }
      try{
        await c.getTransaction({hash:known});
        if(row.state==='queued')await submit(known);
        return;
      }catch(e){if(e.name!=='TransactionNotFoundError')throw e;}
      if((row.hash||row.reserved_hash)&&!stored)throw Error('Recover the original relay journal before retrying');
    }
    if(Date.now()>=Math.min(until,invoice.expires*1000,row.deadline*1000)){
      if(row.state==='submitted')return;
      if(book.existing(job,invoice)?.status==='awaiting_owner'){
        // This envelope never reached the journal’s before-broadcast transition.
        book.db.prepare('DELETE FROM envelopes WHERE invoice=?').run(invoice.id);
      }
      await publish('failed','Authorization expired before settlement.',row.hash);return;
    }
    await recheck(c,job,invoice,request);
    const auth=await authorization(c,invoice,BigInt(row.anchor),row.deadline);
    if(row.digest!==auth.digest||!same(await readOwner(c),auth.owner)||
      !await verifyTypedData({...auth.typed,address:auth.owner,signature:row.signature})){
      await publish('failed','Owner authorization could not be verified.');return;
    }
    const state=await book.reserve(job,invoice,async()=>JSON.parse(row.decision));
    if(!['awaiting_owner','submitted','paid'].includes(state.status)){
      await publish('failed','Purchase policy declined this invoice.');return;
    }
    const latest=await c.getBlock();
    if((latest.baseFeePerGas??feeCeiling)+priorityCeiling>feeCeiling) return;
    if(await c.getBalance({address:relayAddress})<gasLimit*feeCeiling)return;
    if(!stored){
      const nonce=await c.getTransactionCount({address:relayAddress,blockTag:'pending'});
      const raw=await signer.signTransaction({type:'eip1559',chainId:sepolia.id,to:account,nonce,value:0n,
        gas:gasLimit,maxFeePerGas:feeCeiling,maxPriorityFeePerGas:priorityCeiling,data:auth.encode(row.signature)});
      book.db.prepare('INSERT OR IGNORE INTO envelopes(invoice,raw,nonce) VALUES(?,?,?)').run(invoice.id,raw,nonce);
      stored=book.db.prepare('SELECT raw FROM envelopes WHERE invoice=?').get(invoice.id);
      if(!stored)throw Error('Relay nonce already reserved');
    }
    // settle independently decodes the envelope, validates the signer nonce, simulates
    // the USDC event and resolves ENS immediately before the first transmission.
    if(Date.now()>=until)return;
    const out=await settle(book,job,invoice,rpc,stored.raw as Hex,transport,submit,until,
      async hash=>{await service({action:'reserveHash',ticket:row.ticket,hash});});
    if(out.status==='paid'){
      const proof=await confirmedPayment(c,out.hash as Hex,invoice);
      await submit(out.hash as Hex);
      await publish('verified','Canonical USDC transfer verified in block '+proof.block+'.',out.hash);
    }else if(out.status==='failed'){await publish('failed','The governed transfer did not settle.',out.hash);}
  }
  try{
    while(Date.now()<until){
      try{const {row}=await service({action:'next'});if(row)await processRow(row);}
      catch(error){
        // Never log request bodies, raw transactions, API credentials or RPC error dumps.
        console.error('Relay paused for reconciliation.',error instanceof Error?error.name:'Error');
      }
      if(env.RELAY_ONCE==='1')return;
      await sleep(5000);
    }
  }finally{book.db.close();}
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)
  run().catch(()=>{console.error('Relay startup failed. Check protected configuration.');process.exitCode=1;});
