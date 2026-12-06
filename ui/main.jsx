import React,{useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {isReceiptRequest,lastPreviewFromHistory,parseChat} from './chat.ts';
import {preview} from './flow.ts';
import {ChatStep} from './Timeline.jsx';
import {Evidence} from './Evidence.jsx';
import './style.css';

const storageKey='tabby.chat.v1';
const greeting='What needs captions? Give me your spending limit in test USDC.';
const example='Caption my product demo, max 25 USDC';
function loadChat(){
  try {
    const saved=JSON.parse(sessionStorage.getItem(storageKey));
    if(Array.isArray(saved?.rows)){
      const rows=saved.rows.map(row=>{
        if(row.terms&&!row.answer)return {...row,answer:'Refreshing closed this preview. Ask for a new bill.'};
        if(row.step?.status==='working')return {...row,step:{...row.step,status:'waiting',detail:'Refreshing paused this step. Send your request again.'}};
        if(!saved.plainCopy && row.step)return {...row,step:{...row.step,detail:'Saved from your earlier chat.',facts:[['Original message',row.step.detail]]}};
        return row;
      });
      const last=saved.last??lastPreviewFromHistory(rows);
      return {rows,last,pending:typeof saved.pending==='string'?saved.pending:'',plainCopy:true};
    }
  } catch { /* Storage can be disabled in private browsing. */ }
  return {rows:[],pending:'',plainCopy:true};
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
    <p>{terms.amount} test USDC to {terms.provider}.</p>
    <p>This reviews the bill. The owner signs separately.</p>
    <p>Expires {new Date(terms.expires*1000).toLocaleTimeString()}.</p>
    <details className="chat-details"><summary>Details</summary><dl>
      <div><dt>Payment address</dt><dd>{terms.payee}</dd></div>
      <div><dt>Bill number</dt><dd>{terms.id}</dd></div>
      <div><dt>Network</dt><dd>Ethereum Sepolia</dd></div>
    </dl></details>
    {answer?<p>{answer}</p>:expired?<p>This bill expired. Ask for a new one.</p>:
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
    const run=crypto.randomUUID(),recorded=isReceiptRequest(text);
    setChat(c=>({...c,rows:[...c.rows.map(row=>row.terms&&!row.answer?{...row,answer:'Your new request closed this preview.'}:row),{id:run,user:true,text}]}));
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
        if(result.reused)append({id:run+'context',text:`I’ll use a limit of ${result.terms.limit} test USDC.`});
        const terms=await preview(result.job,emit);
        if(terms)append({id:run+'review',terms});
      }
    } catch {append({id:run+'error',text:'The preview stopped. Send your request again.'});}
    finally {running.current=false;setBusy(false);}
  }
  function answer(row,approved){
    const expired=Date.now()>=row.terms.expires*1000;
    const reply=expired?'This bill expired. Ask for a new one.':approved?'Ready for the owner to sign. This bill is still unpaid.':'You declined. This bill is still unpaid.';
    setChat(c=>{
      if(c.rows.find(r=>r.id===row.id)?.answer)return c;
      return {...c,rows:[...c.rows.map(r=>r.id===row.id?{...r,answer:reply}:r),{id:row.id+'choice',user:true,text:approved?'Approve':'Decline'}]};
    });
  }
  return <><header><div className="bar"><a className="brand" href="/" aria-label="Tabby home"><i className="mark" aria-hidden="true"/>Tabby</a>
    <span className="network"><i aria-hidden="true"/>Test money only</span></div></header>
    <main><h1>Chat with Tabby<span>.</span></h1>
    <div className="transcript" role="log" aria-label="Chat history" aria-live="polite" ref={log}
      onScroll={()=>{const e=log.current;follow.current=e.scrollHeight-e.clientHeight-e.scrollTop<72;}}>
      <article className="message"><b className="who">Tabby</b><p>{greeting}</p><p>This chat previews bills. It never sends money.</p>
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
      <button className="trace" type="button" disabled={busy} onClick={()=>send('Check the earlier payment')}>Check the earlier payment ↗</button>
    </form></main></>;
}
createRoot(document.getElementById('root')).render(<Chat/>);
