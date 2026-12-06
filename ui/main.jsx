import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { makeJob } from './job.ts';
import './style.css';

function JobForm() {
  const [task, setTask] = useState('Caption a 30-second product demo in English.');
  const [amount, setAmount] = useState('25');
  const [name, setName] = useState('tabby.eth');
  const [message, setMessage] = useState('');
  let job, validation;
  try { job = makeJob(task, amount, name); } catch (error) { validation = error.message; }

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
        <form onSubmit={download} onChange={() => setMessage('')}>
          <label htmlFor="task">Captioning task</label>
          <textarea id="task" required rows="3" value={task} onChange={e => setTask(e.target.value)} />
          <div className="pair"><div>
            <label htmlFor="budget">Maximum spend</label>
            <div className="currency"><input id="budget" required type="text" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} /><span>USDC</span></div>
          </div><div>
            <label htmlFor="provider">Provider ENS name</label>
            <input id="provider" required spellCheck="false" autoCapitalize="none" value={name} onChange={e => setName(e.target.value)} />
          </div></div>
          <button type="submit">Download job file <span aria-hidden="true">↓</span></button>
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
    </main>
  </>;
}
createRoot(document.getElementById('root')).render(<JobForm />);
