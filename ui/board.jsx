import React,{useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {formatUnits} from 'viem';
import {account} from '../chain/uniswap.ts';
import {hashes,explorer} from './receipts.ts';
import {titles,statusText} from './stage-labels.ts';
import ens from './marks/ens.svg';
import uniswap from './marks/uniswap.svg';
import bloxchain from './marks/bloxchain.svg';

const ensPage='https://sepolia.app.ens.domains/tabby.eth';
const chain='https://sepolia.etherscan.io';
const outcomes={lookup:'Seller found',question:'Answered',chitchat:'Answered',need_budget:'Needs a limit',need_task:'Needs a task',approved:'Approved for review',paid:'Approved and paid',refused:'Refused',
  funds:'Waiting for funds',model:'Waiting for AI',error:'Stopped'};
const units=value=>formatUnits(BigInt(value),6);
const stamp=new Intl.DateTimeFormat('en-GB',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',
  second:'2-digit',timeZone:'UTC',timeZoneName:'short'});
const duration=ms=>ms<1000?ms+' ms':(ms/1000).toFixed(2)+' s';
function When({ms}){return <time dateTime={new Date(ms).toISOString()}>{stamp.format(ms)}</time>;}
function Amount({value}){return <>{units(value)} <small>test USDC</small></>;}
function Tag({outcome}){return <span className={'board-tag '+outcome}>{outcomes[outcome]}</span>;}
const loading='Loading…';
function Agent({live,error}) {
  const records=live?.records;
  const status=records?'Name resolves':live||error?'Lookup unavailable':'Checking name…';
  return <section className="identity board-card" aria-labelledby="identity-title">
    <div className="card-top"><h2 id="identity-title">Agent</h2><span className={'name-state'+(records?' online':'')}>{status}</span></div>
    <p className="agent-name"><a href={ensPage}>tabby.eth ↗</a></p>
    <dl className="facts"><div><dt>Tabby’s spending wallet</dt><dd><a href={chain+'/address/'+account}>{account}</a></dd></div>
      <div><dt>Seller’s bill</dt><dd>{records?<a href={records.endpoint}>{records.endpoint}</a>:status}</dd></div>
      <div><dt>Seller’s wallet</dt><dd>{records?<a href={chain+'/address/'+records.payee}>{records.payee}</a>:status}</dd></div></dl>
    <details><summary>Details</summary><p>ENS supplies both seller records on Sepolia.</p>
      <p>The bill uses <code>com.tabby.invoice</code>. The payment address uses coin type 2158638759.</p>
      {records&&<a href={chain+'/block/'+records.block}>Read at block {records.block} ↗</a>}</details>
  </section>;
}
function Budget({purchase,live,logMessage,stateMessage}){
  const balance=live?.balance;
  const percent=purchase?Number(BigInt(purchase.amount_units)*10000n/BigInt(purchase.limit_units))/100:0;
  return <section className="budget board-card" aria-labelledby="budget-title"><h2 id="budget-title">Budget</h2>
    <p className="muted">Last paid caption job</p>
    {purchase?<><p className="budget-amount">{units(purchase.amount_units)} <small>of {units(purchase.limit_units)} test USDC spent</small></p>
      <progress aria-label="Share of the job budget spent" max="100" value={percent}/></>:<p>{logMessage}</p>}
    <div className="balance"><h3>Current wallet balance</h3>
      <p>{balance?<Amount value={balance.units}/>:stateMessage}</p>
      {balance&&<a href={chain+'/block/'+balance.block}>Balance at block {balance.block} ↗</a>}</div>
  </section>;
}
function Activity({rows,message,before,onMore,busy,pageError}) {
  return <section id="activity" className="board-card"><h2>Activity</h2>
    {rows.length?<ol className="decisions">{rows.map(r=><li key={r.id}>
      <div className="decision-top"><Tag outcome={r.outcome}/><When ms={r.finished_ms}/></div>
      <p>{r.reason}</p>{r.receipt_hash&&<a href={explorer(r.receipt_hash)}>View payment ↗</a>}</li>)}</ol>:<p>{message}</p>}
    {before&&<button className="secondary more" onClick={onMore} disabled={busy}>{busy?'Loading…':'Show earlier decisions'}</button>}
    {pageError&&<p role="status">Earlier decisions could not load.</p>}
  </section>;
}
function Purchases({purchases,message}) {
  return <section id="purchases" className="board-card"><h2>Purchases</h2>
    {purchases?.length?<ul className="purchase-list">{purchases.map(p=><li key={p.receipt_hash}>
      <span>Caption bill · {p.provider}</span><strong><Amount value={p.amount_units}/></strong>
      <When ms={p.finished_ms}/><a href={explorer(p.receipt_hash)}>View Etherscan receipt ↗</a></li>)}</ul>:<p>{message}</p>}
  </section>;
}
function Safety({checks,message}) {
  return <section id="safety" className="board-card"><h2>Safety</h2><p className="muted">Recorded bill checks</p>
    {checks?<dl className="safety-counts"><div><dt>Passed</dt><dd>{checks.passed}</dd></div>
      <div><dt>Refused</dt><dd>{checks.refused}</dd></div></dl>:<p>{message}</p>}
    <p>The wallet also blocked a WETH payment.</p><a href={explorer(hashes.rejected)}>View the blocked payment ↗</a>
  </section>;
}
const partners=[
  ['ENS',ens,'Finds the seller’s billing link and payment address.','Look up the name',ensPage],
  ['Uniswap',uniswap,'Traded for the missing 5.01 test USDC.','View the trade',explorer(hashes.swap)],
  ['Bloxchain',bloxchain,'The wallet allowed USDC and blocked the WETH payment.','View the wallet rule',explorer(hashes.rules)]
];
function Partners(){return <section id="partners" className="board-section"><h2>Partners</h2><div className="partners-grid">
  {partners.map(([name,logo,text,label,url])=><article className="integration" key={name}>
    <img src={logo} alt="" width="34" height="34"/><h3>{name}</h3><p>{text}</p><a href={url}>{label} ↗</a></article>)}
  </div></section>;}
const tools=[
  ['Look up a name','Read the seller’s details from ENS.'],['Read a bill','Get the price and payment deadline.'],
  ['Ask the AI','Ask whether the seller can do the job.'],['Check the rules','Check the recipient, currency, budget, and deadline.'],
  ['Swap tokens','The owner approves the trade outside chat.'],['Pay a bill','The owner signs before the wallet pays.']
];
function Tools(){return <section id="tools" className="board-card"><h2>Tools</h2><dl className="tool-list">
  {tools.map(([name,text])=><div key={name}><dt>{name}</dt><dd>{text}</dd></div>)}</dl></section>;}
function Trace({run,message}){
  if(!run)return <section id="trace" className="board-card"><h2>Latest run</h2><p>{message}</p></section>;
  const skipped=run.steps?.some(s=>s.label==='Model proposal'&&s.status==='skipped');
  return <section id="trace" className="board-card"><div className="card-top"><h2>Latest run</h2><Tag outcome={run.outcome}/></div>
    <When ms={run.finished_ms}/><p>{run.reason}</p>
    <dl className="trace-meta"><div><dt>AI model</dt><dd>{run.model??(skipped?'AI skipped':'No model answered')}</dd></div>
      <div><dt>Total time</dt><dd>{run.elapsed_ms===null?'Time unavailable':duration(run.elapsed_ms)}</dd></div></dl>
    {run.steps?<ol className="trace-steps">{run.steps.map((s,i)=><li key={i}><span>{titles[s.label]??s.label}</span>
      <small>{statusText[s.status]}</small><strong>{s.elapsedMs===null?'—':duration(s.elapsedMs)}</strong></li>)}</ol>
      :<p>This purchase predates timing records.</p>}
    <details><summary>Details</summary><p>Times come from the server clock.</p>
      <p>Fast steps can show zero. Skipped steps have no time.</p></details>
  </section>;
}

async function read(path,signal){
  const response=await fetch(path,{cache:'no-store',signal});
  if(!response.ok)throw Error('Read failed');
  return response.json();
}
function Board(){
  const [log,setLog]=useState(null),[live,setLive]=useState(null),[refresh,setRefresh]=useState(0);
  const [failed,setFailed]=useState({}),[pending,setPending]=useState(true);
  const [older,setOlder]=useState(null),[paging,setPaging]=useState(false),[pageError,setPageError]=useState(false);
  useEffect(()=>{
    const onFocus=()=>setRefresh(n=>n+1);
    const timer=setInterval(()=>{if(document.visibilityState==='visible')onFocus();},60000);
    window.addEventListener('focus',onFocus);
    return ()=>{clearInterval(timer);window.removeEventListener('focus',onFocus);};
  },[]);
  useEffect(()=>{
    const controller=new AbortController();const {signal}=controller;setPending(true);
    const load=async(path,apply,key)=>{
      try {const data=await read(path,signal);if(!signal.aborted){apply(data);setFailed(f=>({...f,[key]:false}));}}
      catch {if(!signal.aborted)setFailed(f=>({...f,[key]:true}));}
    };
    Promise.all([load('/api/dashboard',setLog,'log'),load('/api/agent-state',setLive,'state')])
      .then(()=>{if(!signal.aborted)setPending(false);});
    return ()=>controller.abort();
  },[refresh]);
  const head=log?.activity[0]?.id;
  const currentPage=older?.head===head?older:null;
  const before=currentPage?currentPage.nextBefore:log?.nextBefore;
  async function more(){
    if(!before||paging)return;
    setPaging(true);setPageError(false);
    try {
      const next=await read('/api/dashboard?before='+before);
      setOlder({head,nextBefore:next.nextBefore,rows:[...(currentPage?.rows??log.activity),...next.activity]});
    } catch {setPageError(true);}finally{setPaging(false);}
  }
  const rows=[...new Map([...(log?.activity??[]),...(currentPage?.rows??[])].map(r=>[r.id,r])).values()].sort((a,b)=>b.id-a.id);
  const logMessage=failed.log?'The run log is unavailable.':log?'No records yet.':loading;
  const liveState=failed.state?null:live;
  const stateMessage=failed.state||live?'Balance unavailable.':loading;
  return <><div className="board-grid overview">
      <Agent live={liveState} error={failed.state}/><Budget live={liveState} purchase={log?.purchases[0]} logMessage={logMessage} stateMessage={stateMessage}/>
    </div><div className="update-bar"><span role="status">{pending?'Checking records…':failed.log||failed.state?'Some records could not refresh.':
      live?.checkedAt?<>Last wallet check <When ms={live.checkedAt}/></>:null}</span>
      <button className="secondary more" disabled={pending} onClick={()=>setRefresh(n=>n+1)}>Refresh</button></div>
    <div className="board-grid records"><Activity rows={rows} message={logMessage} before={before} onMore={more} busy={paging} pageError={pageError}/>
      <div className="board-stack"><Purchases purchases={log?.purchases} message={logMessage}/><Safety checks={log?.checks} message={logMessage}/></div></div>
    <Partners/><div className="board-grid detail-grid"><Tools/><Trace run={log?.latest} message={logMessage}/></div></>;
}
createRoot(document.getElementById('agent-board')).render(<Board/>);
