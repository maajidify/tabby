import React,{useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {lastPreviewFromHistory,parseChat} from './chat.ts';
import {preview} from './flow.ts';
import {ChatStep} from './Timeline.jsx';
import {PaymentReview} from './PaymentReview.jsx';
import {WalletConnect} from './WalletConnect.jsx';
import {Evidence} from './Evidence.jsx';
import './style.css';

const storageKey='tabby.chat.v1';
const greeting='What would you like captioned? Give me a task and a spending limit.';
const example='Caption my product demo, max 25 USDC';
function loadChat(){
  try {
    const saved=JSON.parse(sessionStorage.getItem(storageKey));
    if(Array.isArray(saved?.rows)){
      const rows=saved.rows.map(row=>{
        if(row.terms&&!row.answer&&!row.started)return {...row,answer:'Preview closed on refresh. Request a fresh invoice to review it again.'};
        if(row.step?.status==='working')return {...row,step:{...row.step,status:'waiting',detail:'Preview interrupted by refresh. Send the request again.'}};
        return row;
      });
      const last=saved.last??lastPreviewFromHistory(rows);
      return {rows,last,pending:typeof saved.pending==='string'?saved.pending:''};
    }
  } catch { /* Storage can be disabled in private browsing. */ }
  return {rows:[],pending:''};
}

function Chat(){
  const [chat,setChat]=useState(loadChat),[draft,setDraft]=useState(''),[busy,setBusy]=useState(false);
  const [owner,setOwner]=useState(undefined);
  const paying=chat.rows.some(r=>r.started&&!r.finished);
  const running=useRef(false),log=useRef(null),follow=useRef(true);
  useEffect(()=>{try{sessionStorage.setItem(storageKey,JSON.stringify(chat));}catch{}},[chat]);
  useEffect(()=>{if(follow.current&&log.current)log.current.scrollTop=log.current.scrollHeight;},[chat]);
  function append(row){setChat(c=>({...c,rows:[...c.rows,row]}));}
  async function send(value){
    const text=value.trim();if(!text||running.current||paying)return;
    running.current=true;setBusy(true);setDraft('');follow.current=true;
    const run=crypto.randomUUID(),recorded=text.toLowerCase()==='trace settled payment';
    setChat(c=>({...c,rows:[...c.rows.map(row=>row.terms&&!row.answer?{...row,answer:'Closed when a new request started.'}:row),{id:run,user:true,text}]}));
    function emit(step){
      const id=run+step.label,row={id,step,recorded};
      setChat(c=>({...c,rows:c.rows.some(r=>r.id===id)?c.rows.map(r=>r.id===id?row:r):[...c.rows,row]}));
    }
    try {
      if(recorded){
        append({id:run+'evidence',evidence:true});
        const {traceSettlement}=await import('./trace.ts');
        await traceSettlement(emit);
      }else {
        const result=parseChat(text,chat.pending,chat.last);
        if('question' in result){
          setChat(c=>({...c,pending:result.task,rows:[...c.rows,{id:run+'question',text:result.question}]}));
          return;
        }
        setChat(c=>({...c,pending:'',last:result.terms}));
        if(result.reused)append({id:run+'context',text:`Previewing “${result.terms.task}” with a ${result.terms.limit} USDC limit.`});
        const terms=await preview(result.job,emit);
        if(terms)append({id:run+'review',terms});
      }
    } catch {append({id:run+'error',text:'The preview was interrupted. Send the request again.'});}
    finally {running.current=false;setBusy(false);}
  }
  function updatePayment(id,patch){
    setChat(c=>{
      const row=c.rows.find(r=>r.id===id);
      if(!row||row.finished||Object.entries(patch).every(([k,v])=>row[k]===v))return c;
      return {...c,rows:c.rows.map(r=>r.id===id?{...r,...patch}:r)};
    });
  }
  return <><header><div className="bar"><div className="brand"><i className="mark" aria-hidden="true"/>Tabby</div>
    <span className="network"><i aria-hidden="true"/>Ethereum Sepolia</span></div></header>
    <main><h1>Chat with Tabby<span>.</span></h1>
    <WalletConnect onChange={setOwner}/>
    <div className="transcript" role="log" aria-label="Purchase conversation" aria-live="polite" ref={log}
      onScroll={()=>{const e=log.current;follow.current=e.scrollHeight-e.clientHeight-e.scrollTop<72;}}>
      <article className="message"><b className="who">Tabby</b><p>{greeting}</p>
        <button className="secondary quick" disabled={busy||paying} onClick={()=>send(example)}>{example}</button></article>
      {chat.rows.map(row=><article className={'message'+(row.user?' user':'')} key={row.id}>
        <b className="who">{row.user?'You':'Tabby'}</b>
        {row.step?<ChatStep step={row.step} recorded={row.recorded}/>:row.terms?<PaymentReview row={row} owner={owner} save={patch=>updatePayment(row.id,patch)}/>:row.evidence?<Evidence/>:<p>{row.text}</p>}
      </article>)}
    </div>
    <form onSubmit={e=>{e.preventDefault();send(draft);}}>
      <label htmlFor="message">Message Tabby</label>
      <div className="composer"><textarea id="message" rows="2" maxLength={800} value={draft} placeholder="Caption my product demo, max 25 USDC"
        onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();send(draft);}}}/>
      <button disabled={busy||paying||!draft.trim()} type="submit">{busy?'Working…':'Send'}</button></div>
      <button className="trace" type="button" disabled={busy||paying} onClick={()=>send('Trace settled payment')}>Trace settled payment ↗</button>
    </form></main></>;
}
createRoot(document.getElementById('root')).render(<Chat/>);
