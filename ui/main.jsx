import React,{useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {loadChat,storageKey} from './chat.ts';
import {sendChat} from './flow.ts';
import {ChatStep} from './Timeline.jsx';
import {Evidence} from './Evidence.jsx';
import {explorer} from './receipts.ts';
import './style.css';

const prompts=['Find captioning services','Caption my product demo, max 30 test USDC'];
function Chat(){
  const [chat,setChat]=useState(loadChat),[draft,setDraft]=useState(''),[busy,setBusy]=useState(false);
  const lock=useRef(false),log=useRef(null),follow=useRef(true);
  useEffect(()=>{try{sessionStorage.setItem(storageKey,JSON.stringify(chat));}catch{}},[chat]);
  useEffect(()=>{if(follow.current&&log.current)log.current.scrollTop=log.current.scrollHeight;},[chat]);
  const append=row=>setChat(c=>({rows:[...c.rows,row]}));
  async function send(value,receipt=false){
    const message=value.trim();if(!message||lock.current)return;
    lock.current=true;setBusy(true);setDraft('');follow.current=true;
    const id=crypto.randomUUID();append({id,user:true,text:message});
    function emit(step){
      const key=id+step.label,row={id:key,step,recorded:receipt};
      setChat(c=>({rows:c.rows.some(r=>r.id===key)?c.rows.map(r=>r.id===key?row:r):[...c.rows,row]}));
    }
    try{
      if(receipt){
        append({id:id+'receipts',evidence:true});
        const {traceSettlement}=await import('./trace.ts');await traceSettlement(emit);
      }else{
        const result=await sendChat(message,emit);
        if(result.error)append({id:id+'error',system:true,text:result.error});
        else append({id:id+'reply',text:result.answer,model:result.model});
      }
    }catch(error){append({id:id+'error',system:true,text:error.message==='Please try again in one minute.'?error.message:'Chat was interrupted. Please try again.'});}
    finally{lock.current=false;setBusy(false);}
  }
  return <><header><div className="bar"><a className="brand" href="/" aria-label="Tabby home"><img className="mark" src="/tabby-logo.png" width="38" height="38" alt=""/>Tabby</a>
    <nav className="page-links" aria-label="Pages"><a href="/dashboard">Dashboard</a></nav>
    <span className="network"><i aria-hidden="true"/>Test money only</span></div></header>
    <main><h1>Chat with Tabby<span>.</span></h1>
    <div className="transcript" role="log" aria-label="Chat history" aria-live="polite" ref={log}
      onScroll={()=>{const e=log.current;follow.current=e.scrollHeight-e.clientHeight-e.scrollTop<72;}}>
      {!chat.rows.length&&<div className="chat-intro"><p>Check a caption bill or explore earlier payments. No wallet needed.</p>
        {prompts.map(prompt=><button className="secondary quick" key={prompt} disabled={busy} onClick={()=>send(prompt)}>{prompt}</button>)}</div>}
      {chat.rows.map(row=><article className={'message'+(row.user?' user':'')} key={row.id}>
        <b className="who">{row.user?'You':row.system?'Chat status':'Tabby'}</b>
        {row.step?<ChatStep step={row.step} recorded={row.recorded}/>:row.evidence?<Evidence/>:<p>{row.text}</p>}
        {row.receiptHash&&/^0x[0-9a-f]{64}$/i.test(row.receiptHash)&&
          <a href={explorer(row.receiptHash)} target="_blank" rel="noreferrer">View saved transaction ↗</a>}
        {row.model&&<small className="answered">Answered by {row.model}</small>}
      </article>)}
    </div>
    <form onSubmit={e=>{e.preventDefault();send(draft);}}>
      <label htmlFor="message">Message Tabby</label>
      <div className="composer"><textarea id="message" rows="2" maxLength={800} value={draft} placeholder="What would you like to do?"
        onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();send(draft);}}}/>
      <button disabled={busy||!draft.trim()} type="submit">{busy?'Working…':'Send'}</button></div>
      <p className="chat-note">The dashboard shows outcomes and times. Your messages stay out of the public log.</p>
      <button className="trace" type="button" disabled={busy} onClick={()=>send('Check the earlier payment',true)}>Check the earlier payment ↗</button>
    </form></main></>;
}
createRoot(document.getElementById('root')).render(<Chat/>);
