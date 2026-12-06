import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {checkProposal} from './fireworks.ts';
import type {Candidate, Decision} from './fireworks.ts';
import {policy} from './policy.ts';
export {policy} from './policy.ts';

export type Job = {id: string; task: string; budget: string; provider: Candidate & {payee: string; endpoint?:string}};
export type Invoice = {id: string; jobId: string; providerId: string; chainId: number;
  token: string; payee: string; amount: string; expires: number};
export type Receipt = {hash: string; block: string; amount: string; jobId: string; invoiceId: string; payee: string};
export type State = {status: 'awaiting_owner'|'submitted'|'paid'|'failed'; servedModel: string;
  reason: string; hash?: string; receipt?: Receipt};
export class Purchases {
  db: DatabaseSync;
  constructor(path: string) {
    this.db=new DatabaseSync(path);
    this.db.exec(`PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS purchases(
        job TEXT PRIMARY KEY, provider TEXT NOT NULL, invoice TEXT NOT NULL, binding TEXT NOT NULL,
        hash TEXT UNIQUE, state TEXT NOT NULL, UNIQUE(provider,invoice)
      ) STRICT;`);
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const columns=this.db.prepare('PRAGMA table_info(purchases)').all();
      if (!columns.some(c=>c.name==='terms')) this.db.exec('ALTER TABLE purchases ADD COLUMN terms TEXT');
      this.db.exec('COMMIT');
    } catch (e) { this.db.exec('ROLLBACK'); throw e; }
  }
  snapshot(id: string): {job:Job; invoice:Invoice} | undefined {
    const row=this.db.prepare('SELECT terms FROM purchases WHERE job=?').get(id);
    return row?.terms ? JSON.parse(String(row.terms)) : undefined;
  }
  private binding(job: Job,i: Invoice) {
    return createHash('sha256').update(JSON.stringify([job.id,job.task,job.budget,job.provider.id,job.provider.service,
      job.provider.payee.toLowerCase(),i.id,i.jobId,i.providerId,i.chainId,i.token.toLowerCase(),i.payee.toLowerCase(),i.amount,i.expires,...(job.provider.endpoint ? [job.provider.endpoint] : [])])).digest('hex');
  }
  existing(job: Job,i: Invoice): State|undefined {
    const row=this.db.prepare('SELECT binding,state FROM purchases WHERE job=? OR (provider=? AND invoice=?)')
      .get(job.id,i.providerId,i.id);
    if (!row) return;
    if(row.binding!==this.binding(job,i)) throw Error('Job or invoice already reserved with different terms');
    return JSON.parse(String(row.state));
  }
  async reserve(job: Job,i: Invoice,choose: ()=>Promise<Decision>) {
    const saved=this.existing(job,i);
    if(saved?.status==='paid' || saved?.status==='submitted' || saved?.status==='failed') return saved;
    const refused=policy(job,i);
    if(refused) return {status:'refused' as const,reason:refused};
    if(saved) return saved;
    const decision=await choose();
    const p=checkProposal(decision.proposal,job.provider.id);
    if(p.choice==='decline') return {status:'declined' as const,reason:p.reason,servedModel:decision.servedModel};
    const after=policy(job,i);
    if(after) return {status:'refused' as const,reason:after};
    // A job authorizes one invoice. Its unique row reserves that amount across processes and restarts.
    const state:State={status:'awaiting_owner',reason:p.reason,servedModel:decision.servedModel};
    this.db.prepare('INSERT OR IGNORE INTO purchases(job,provider,invoice,binding,state,terms) VALUES(?,?,?,?,?,?)')
      .run(job.id,i.providerId,i.id,this.binding(job,i),JSON.stringify(state),JSON.stringify({job,invoice:i}));
    return this.existing(job,i)!;
  }
  submit(job: Job,i: Invoice,hash: string) {
    const s=this.existing(job,i);
    if(!s||s.status!=='awaiting_owner')throw Error('Purchase is not awaiting authorization');
    const reason=policy(job,i); if(reason)throw Error(reason);
    const next={...s,status:'submitted',hash};
    const r=this.db.prepare('UPDATE purchases SET hash=?,state=? WHERE job=? AND hash IS NULL')
      .run(hash,JSON.stringify(next),job.id);
    if(!r.changes && this.existing(job,i)?.hash!==hash)throw Error('A different transaction is already pending');
  }
  finish(job: Job,i: Invoice,hash:string,receipt?: Receipt) {
    const s=this.existing(job,i);
    if(!s||s.hash!==hash||s.status!=='submitted')throw Error('Unknown pending transaction');
    const next:State={...s,status:receipt?'paid':'failed',receipt};
    this.db.prepare('UPDATE purchases SET state=? WHERE job=? AND hash=?').run(JSON.stringify(next),job.id,hash);
    return next;
  }
}
