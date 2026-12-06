import React,{useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {lastPreviewFromHistory,parseChat} from './chat.ts';
import {preview} from './flow.ts';
import {ChatStep} from './Timeline.jsx';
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
        if(row.terms&&!row.answer)return {...row,answer:'Preview closed on refresh. Request a fresh invoice to review it again.'};
        if(row.step?.status==='working')return {...row,step:{...row.step,status:'waiting',detail:'Preview interrupted by refresh. Send the request again.'}};
        return row;
      });
      const last=saved.last??lastPreviewFromHistory(rows);
      return {rows,last,pending:typeof saved.pending==='string'?saved.pending:''};
    }
  } catch { /* Storage can be disabled in private browsing. */ }
  return {rows:[],pending:''};
}

function Approval({row,onAnswer}){
  const {terms,answer}=row;
  const [expired,setExpired]=useState(()=>Date.now()>=terms.expires*1000);
  useEffect(()=>{
    if(answer)return;
    const timer=setTimeout(()=>setExpired(true),Math.max(0,terms.expires*1000-Date.now()));
    return ()=>clearTimeout(timer);
  },[terms.expires,answer]);
  return <><strong>Approve payment?</strong>
    <p>{terms.amount} test USDC to {terms.provider} on Ethereum Sepolia</p>
    <p>{terms.payee}<br/>Invoice {terms.id}<br/>Expires {new Date(terms.expires*1000).toLocaleString()}</p>
    {answer?<p>{answer}</p>:expired?<p>Invoice expired. Send a new request for a fresh quote.</p>:
      <div className="actions"><button onClick={()=>onAnswer(row,true)}>Approve</button>
        <button className="secondary" onClick={()=>onAnswer(row,false)}>Decline</button></div>}
  </>;
}

function Chat(){
  const [chat,setChat]=useState(loadChat),[draft,setDraft]=useState(''),[busy,setBusy]=useState(false);
  const running=useRef(false),log=useRef(null),follow=useRef(true);
  useEffect(()=>{try{sessionStorage.setItem(storageKey,JSON.stringify(chat));}catch{}},[chat]);
  useEffect(()=>{if(follow.current&&log.current)log.current.scrollTop=log.current.scrollHeight;},[chat]);
  function append(row){setChat(c=>({...c,rows:[...c.rows,row]}));}
  async function send(value){
    const text=value.trim();if(!text||running.current)return;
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
  function answer(row,approved){
    const expired=Date.now()>=row.terms.expires*1000;
    const reply=expired?'Invoice expired. Request a fresh quote.':approved?'Ready for owner signature. This preview ends here. The invoice is unpaid.':'Declined. The invoice is unpaid.';
    setChat(c=>{
      if(c.rows.find(r=>r.id===row.id)?.answer)return c;
      return {...c,rows:[...c.rows.map(r=>r.id===row.id?{...r,answer:reply}:r),{id:row.id+'choice',user:true,text:approved?'Approve':'Decline'}]};
    });
  }
  return <><header><div className="bar"><a className="brand" href="/" aria-label="Tabby home"><i className="mark" aria-hidden="true"/>Tabby</a>
    <span className="network"><i aria-hidden="true"/>Ethereum Sepolia</span></div></header>
    <main><h1>Chat with Tabby<span>.</span></h1>
    <div className="transcript" role="log" aria-label="Purchase conversation" aria-live="polite" ref={log}
      onScroll={()=>{const e=log.current;follow.current=e.scrollHeight-e.clientHeight-e.scrollTop<72;}}>
      <article className="message"><b className="who">Tabby</b><p>{greeting}</p>
        <button className="secondary quick" disabled={busy} onClick={()=>send(example)}>{example}</button></article>
      {chat.rows.map(row=><article className={'message'+(row.user?' user':'')} key={row.id}>
        <b className="who">{row.user?'You':'Tabby'}</b>
        {row.step?<ChatStep step={row.step} recorded={row.recorded}/>:row.terms?<Approval row={row} onAnswer={answer}/>:row.evidence?<Evidence/>:<p>{row.text}</p>}
      </article>)}
    </div>
    <form onSubmit={e=>{e.preventDefault();send(draft);}}>
      <label htmlFor="message">Message Tabby</label>
      <div className="composer"><textarea id="message" rows="2" maxLength={800} value={draft} placeholder="Caption my product demo, max 25 USDC"
        onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();send(draft);}}}/>
      <button disabled={busy||!draft.trim()} type="submit">{busy?'Working…':'Send'}</button></div>
      <button className="trace" type="button" disabled={busy} onClick={()=>send('Trace settled payment')}>Trace settled payment ↗</button>
    </form></main></>;
}
createRoot(document.getElementById('root')).render(<Chat/>);
