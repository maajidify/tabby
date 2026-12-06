import React,{useEffect,useRef,useState} from 'react';
import {connect} from './wallet.ts';
export function WalletConnect({onChange}){
  const [message,setMessage]=useState(''),[address,setAddress]=useState(''),[busy,setBusy]=useState(false);
  const revision=useRef(0);
  async function check(interactive){
    const generation=++revision.current;setBusy(true);onChange(undefined);
    try{
      const result=await connect(window.ethereum,interactive);
      if(generation!==revision.current)return;
      setAddress(result.address||'');setMessage(result.message);onChange(result.owner);
    }catch(error){
      if(generation!==revision.current)return;
      setAddress('');setMessage(error?.code===4001?'Wallet request declined.':error.shortMessage||error.message);
    }finally{if(generation===revision.current)setBusy(false);}
  }
  useEffect(()=>{
    const provider=window.ethereum;if(!provider)return;
    const update=()=>check(false),disconnect=()=>{revision.current++;onChange(undefined);setBusy(false);setAddress('');setMessage('Wallet disconnected.');};
    update();provider.on?.('accountsChanged',update);provider.on?.('chainChanged',update);provider.on?.('disconnect',disconnect);
    return ()=>{revision.current++;provider.removeListener?.('accountsChanged',update);provider.removeListener?.('chainChanged',update);provider.removeListener?.('disconnect',disconnect);};
  },[]);
  return <div className="wallet-panel"><button type="button" disabled={busy} onClick={()=>check(true)}>{busy?'Checking wallet…':address?address.slice(0,6)+'…'+address.slice(-4):'Connect wallet'}</button>
    {message&&<small role="status">{message}</small>}</div>;
}
