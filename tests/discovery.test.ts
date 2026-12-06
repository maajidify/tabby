import test from 'node:test';
import assert from 'node:assert/strict';
import {createPublicClient,custom,decodeFunctionData,encodeAbiParameters, namehash,parseAbi,zeroAddress} from 'viem';
import type {Hex} from 'viem';
import {sepolia} from 'viem/chains';
import {discoverPurchase} from '../chain/discovery.ts';
import {policy,Purchases} from '../agent/purchase.ts';
import {usdc} from '../chain/uniswap.ts';

const payee='0x1111111111111111111111111111111111111111', other='0x2222222222222222222222222222222222222222';
const name='tabby.eth', endpoint='https://provider.example/invoice';
const input={id:'captions-1',task:'Caption a product video',budget:'25000000',provider:{id:name,service:'English captions'}};
const invoice={id:'inv-1',jobId:input.id,providerId:name,chainId:sepolia.id,token:usdc,payee,amount:input.budget,expires:Math.floor(Date.now()/1000)+1800};
function resolver(address:Hex=payee,url=endpoint,chain=sepolia.id as number) {
  const lookup=parseAbi(['function resolve(bytes name,bytes data) view returns(bytes,address)']);
  const records=parseAbi(['function text(bytes32,string) view returns(string)','function addr(bytes32,uint256) view returns(bytes)']);
  return createPublicClient({chain:sepolia,transport:custom({request:async({method,params})=>{
    if(method==='eth_chainId') return '0x'+chain.toString(16);
    if(method==='eth_blockNumber') return '0x51';
    assert.equal(method,'eth_call');
    const [call,at]=params as [{to:string;data:Hex},string];
    assert.equal(at,'0x51');
    assert.equal(call.to.toLowerCase(),sepolia.contracts.ensUniversalResolver.address);
    const {args}=decodeFunctionData({abi:lookup,data:call.data});
    assert.equal(args[0],'0x0574616262790365746800');
    const q=decodeFunctionData({abi:records,data:args[1]});
    assert.equal(q.args[0],namehash(name));
    let result: Hex;
    if(q.functionName==='text'){
      assert.equal(q.args[1],'com.tabby.invoice');
      result=encodeAbiParameters([{type:'string'}],[url]);
    }else{
      assert.equal(q.args[1],2158638759n);
      result=encodeAbiParameters([{type:'bytes'}],[address]);
    }
    return encodeAbiParameters([{type:'bytes'},{type:'address'}],[result,other]);
  }})});
}
test('purchase reads both ENS records at one block and fetches the bound job from that endpoint',async()=>{
  const {job,invoice:quote}=await discoverPurchase(resolver(),input,async(url,init)=>{
    assert.equal(String(url),endpoint+'?jobId=captions-1');assert.equal(init?.redirect,'error');
    return Response.json(invoice);
  });
  assert.equal(job.provider.payee,payee);assert.equal(policy(job,quote),undefined);
  const book=new Purchases(':memory:');
  try {
    await book.reserve(job,quote,async()=>({servedModel:'fixture',proposal:{choice:'propose',providerId:name,reason:'Caption service'}}));
    assert.deepEqual(book.snapshot(job.id),{job,invoice:quote});
    const moved=await discoverPurchase(resolver(other),input,async()=>Response.json({...invoice,payee:other}));
    assert.throws(()=>book.existing(moved.job,moved.invoice),/different terms/);
    assert.throws(()=>book.existing({...job,provider:{...job.provider,endpoint:endpoint+'2'}},quote),/different terms/);
  } finally { book.db.close(); }
});
test('an invoice for a different payee stops discovery',async()=>{
  await assert.rejects(discoverPurchase(resolver(other),input,async()=>Response.json(invoice)),/Invoice payee differs/);
});
test('missing records, an unsafe endpoint or the wrong chain stop before the invoice request',async()=>{
  for(const client of [resolver('0x'),resolver(zeroAddress),resolver(payee,''),resolver(payee,'http://provider.example'),resolver(payee,endpoint,1)]){
    let fetched=false;
    await assert.rejects(discoverPurchase(client,input,async()=>{fetched=true;return Response.json(invoice)}));
    assert.equal(fetched,false);
  }
});
