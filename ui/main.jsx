import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { makeJob } from './job.ts';
import {preview} from './flow.ts';
import {Evidence} from './Evidence.jsx';
import './style.css';

function JobForm() {
  const [task, setTask] = useState('Caption a 30-second product demo in English.');
  const [amount, setAmount] = useState('25');
  const [name, setName] = useState('tabby.eth');
  const [message, setMessage] = useState('');
  const [steps, setSteps] = useState([]);
  const [busy, setBusy] = useState(false);
  let job, validation;
  try { job = makeJob(task, amount, name); } catch (error) { validation = error.message; }

  async function run(event) {
    event.preventDefault();
    if (busy) return;
    setMessage('');
    setSteps([]);
    if (!job) { setMessage(validation); return; }
    setBusy(true);
    try {
      await preview(job, step => setSteps(previous => [...previous.filter(s => s.label !== step.label),step]));
    } finally { setBusy(false); }
  }

  function download(event) {
    event.preventDefault();
    if (!job) { setMessage(validation); return; }
    const file = new Blob([JSON.stringify(job, null, 2) + '\n'], { type: 'application/json' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(file);
    link.href = url;
    link.download = 'job.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage('Job file prepared. Use job.json with the purchase CLI to preview the invoice.');
  }

  return <>
    <header><div className="bar"><div className="brand"><i className="mark" aria-hidden="true"/><span>Tabby</span></div>
      <span className="network"><i aria-hidden="true"/>Ethereum Sepolia</span></div></header>
    <main>
      <h1>New captioning job<span>.</span></h1>
      <div className="layout">
        <form onSubmit={run} onChange={() => { setMessage(''); setSteps([]); }}>
          <fieldset disabled={busy}>
          <label htmlFor="task">Captioning task</label>
          <textarea id="task" required rows="3" value={task} onChange={e => setTask(e.target.value)} />
          <div className="pair"><div>
            <label htmlFor="budget">Maximum spend</label>
            <div className="currency"><input id="budget" required type="text" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} /><span>USDC</span></div>
          </div><div>
            <label htmlFor="provider">Provider ENS name</label>
            <input id="provider" required spellCheck="false" autoCapitalize="none" value={name} onChange={e => setName(e.target.value)} />
          </div></div>
          <div className="actions"><button type="submit">{busy ? 'Checking…' : 'Run live preview'}</button>
            <button type="button" className="secondary" onClick={download}>Download job file ↓</button></div>
          </fieldset>
          <p className="feedback" role="status">{message}</p>
        </form>
        <aside aria-labelledby="preview"><div className="paper">
          <div className="ticket-head"><span className="ticket-mark" aria-hidden="true">CC</span><h2 id="preview">Job preview</h2></div>
          <p className="description">{task.trim() || 'Your captioning task'}</p>
          <dl><div><dt>Provider</dt><dd>{job?.provider.id ?? (name.trim() || '—')}</dd></div>
          <div><dt>Service</dt><dd>English captions</dd></div></dl>
          <div className="limit"><span>Spending limit</span><strong>{amount.trim() || '—'} <small>USDC</small></strong></div>
        </div></aside>
      </div>
      {steps.length > 0 && <section className="flow" aria-live="polite"><h2>Live run</h2>
        <ol>{steps.map(step => <li key={step.label} data-status={step.status}>
          <strong>{step.label}</strong><span>{step.detail}</span>
        </li>)}</ol></section>}
      <Evidence/>
    </main>
  </>;
}
createRoot(document.getElementById('root')).render(<JobForm />);
