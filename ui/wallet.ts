import {createWalletClient,custom,verifyTypedData} from 'viem';
import {sepolia} from 'viem/chains';
import {authorization,readOwner,recheck,same} from '../chain/payment.ts';
import {client} from './flow.ts';

export async function connect(provider,interactive=false){
  if(!provider)throw Error('Open this page in a browser with MetaMask or an injected Ethereum wallet.');
  const [address]=await provider.request({method:interactive?'eth_requestAccounts':'eth_accounts'});
  if(!address)return {message:'Connect the Account owner to approve payments.'};
  if(interactive && Number(await provider.request({method:'eth_chainId'}))!==sepolia.id)
    await provider.request({method:'wallet_switchEthereumChain',params:[{chainId:'0xaa36a7'}]});
  if(Number(await provider.request({method:'eth_chainId'}))!==sepolia.id)return {message:'Switch your wallet to Ethereum Sepolia.'};
  const owner=await readOwner(client);
  if(!same(address,owner))return {address,message:'Preview available. Connect the governed Account owner '+owner+' to approve.'};
  return {address,owner,message:'Connected as Account owner · '+address};
}
export async function paymentAPI(action,body){
  const r=await fetch('/api/payment/'+action,{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(body),signal:AbortSignal.timeout(15000),cache:'no-store'});
  const data=await r.json();
  if(!r.ok)throw Error(data.error||'Payment service unavailable');
  return data;
}
export async function signPayment(provider,terms,onStage,valid){
  const {job,invoice,ticket}=terms;
  if(!ticket)throw Error('Run a fresh purchase preview.');
  const checkWallet=async()=>{
    const session=await connect(provider);
    if(!valid()||!session.owner)throw Error(session.message||'Wallet changed. Start a fresh preview.');
    return session.owner;
  };
  const owner=await checkWallet();
  const known=await paymentAPI('status',{ticket});
  if(!['review','prepared'].includes(known.state))return known;
  onStage('Rechecking ENS, invoice, Account balance and owner…');
  await recheck(client,job,invoice);
  const block=known.anchor?BigInt(known.anchor):await client.getBlockNumber({cacheTime:0});
  const deadline=known.deadline??Math.min(invoice.expires,Math.floor(Date.now()/1000)+600,terms.stopAt||Infinity);
  const auth=await authorization(client,invoice,block,deadline);
  if(!same(auth.owner,owner))throw Error('Account ownership changed.');
  const bound=await paymentAPI('prepare',{ticket,digest:auth.digest,anchor:block.toString(),deadline});
  if(bound.state!=='prepared')return bound;
  await checkWallet();
  onStage('Review the exact USDC transfer in your wallet.');
  const signature=await createWalletClient({chain:sepolia,transport:custom(provider)}).signTypedData({...auth.typed,account:owner});
  await checkWallet();
  if(!await verifyTypedData({...auth.typed,address:owner,signature}))throw Error('Owner signature mismatch');
  return paymentAPI('sign',{ticket,digest:auth.digest,signature});
}
