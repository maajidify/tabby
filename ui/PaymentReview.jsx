import React,{useEffect,useRef,useState} from 'react';
import {paymentAPI,signPayment} from './wallet.ts';
import {client} from '../chain/public.ts';
import {account} from '../chain/uniswap.ts';
import {confirmedPayment} from '../chain/payment.ts';
import {PartnerBadge} from './Timeline.jsx';
import {explorer} from './receipts.ts';

export function PaymentReview({row,owner,save}){
  const {terms,started,finished,answer}=row;
  const [note,setNote]=useState(''),[signing,setSigning]=useState(false),[expired,setExpired]=useState(false);
  const lock=useRef(false),wallet=useRef(owner);
  wallet.current=owner;
  const ticket=terms.ticket;
  const cutoff=Math.min(terms.expires,terms.stopAt||Infinity);
  useEffect(()=>{
    const timer=setTimeout(()=>setExpired(true),Math.max(0,cutoff*1000-Date.now()));
    return ()=>clearTimeout(timer);
  },[cutoff]);
  useEffect(()=>{
    if(!started||finished||!ticket)return;
    let cancelled=false,timer;
    async function poll(){
      try{
        const state=await paymentAPI('status',{ticket});
        if(cancelled)return;
        if(state.state==='verified'){
          const receipt=await confirmedPayment(client,state.hash,terms.invoice);
          if(!cancelled)save({finished:true,state:'verified',hash:receipt.hash,answer:'Verified '+terms.amount+' test USDC in Sepolia block '+receipt.block+'.'});
          return;
        }
        if(state.state==='failed'){save({state:'failed',hash:state.hash,finished:true,answer:state.detail||'Payment failed.'});return;}
        if(['queued','submitted'].includes(state.state)){
          save({state:state.state,hash:state.hash,answer:state.state==='submitted'?'Submitted to Sepolia. Waiting for the receipt.':'Owner signed. Waiting for the broadcaster.'});
        }else if(!lock.current && Date.now()>=cutoff*1000){save({finished:true,answer:'Invoice expired before submission.'});return;}
        else if(!lock.current){save({started:false,answer:null});return;}
      }catch{if(!cancelled)setNote('Checking the existing payment again…');}
      if(!cancelled)timer=setTimeout(poll,3500);
    }
    poll();return ()=>{cancelled=true;clearTimeout(timer);};
  },[started,finished,ticket]);
  async function approve(){
    if(lock.current||!owner||Date.now()>=cutoff*1000||finished)return;
    lock.current=true;setSigning(true);setNote('Preparing payment…');save({started:true});
    try{
      const state=await signPayment(window.ethereum,terms,setNote,()=>wallet.current===owner);
      if(state.state==='queued'||state.state==='submitted')save({state:state.state,hash:state.hash,answer:'Owner signed. Tracking this invoice.'});
      setNote('');
    }catch(e){
      setNote(e.code===4001||e.cause?.code===4001?'Wallet request declined.':'Payment could not proceed. Check the wallet and bill.');
    }finally{lock.current=false;setSigning(false);}
  }
  const link=row.hash&&/^0x[0-9a-f]{64}$/i.test(row.hash)?explorer(row.hash):null;
  return <><strong>Approve payment?</strong>
    <p>{terms.amount} test USDC to {terms.provider}.</p>
    <p>Only the wallet owner can sign this bill.</p>
    <p>The broadcaster must be online to send it.</p>
    <details className="chat-details"><summary>Details</summary>
      <p>Recipient</p><p>{terms.payee}</p><p>Bill number</p><p>{terms.id}</p>
      <p>Expires {new Date(cutoff*1000).toLocaleString()}.</p></details>
    {!link&&ticket&&<PartnerBadge partner="Bloxchain" detail="The owner signs. A separate wallet sends the payment." href={'https://sepolia.etherscan.io/address/'+account}/>}
    {answer&&<p>{answer}</p>}{note&&!finished&&<p role="status">{note}</p>}
    {link&&<><a href={link} target="_blank" rel="noreferrer">View payment on Etherscan ↗</a>{' '}
      <PartnerBadge partner="Bloxchain" detail="The broadcaster submitted the owner’s signed transfer through the governed Account." href={link}/></>}
    {!started&&!finished&&!answer&&(expired?<p>Invoice expired. Request a fresh quote.</p>:ticket?<>
      <p>The sending wallet covers fees up to 0.000002185 test ETH.</p>
      {!owner&&<p>Connect the owner’s wallet to sign.</p>}
      <div className="actions"><button disabled={!owner||signing} onClick={approve}>Approve payment</button>
      <button className="secondary" onClick={()=>save({finished:true,answer:'Declined. The invoice is unpaid.'})}>Decline</button></div></>:<p>Run a fresh preview to sign this invoice.</p>)}
  </>;
}
