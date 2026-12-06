import type {PreviewOutcome,Stage} from '../agent/preview.ts';

type QueryResult={results:Row[]};
type SqlValue=string|number|null;
type Row=Record<string,SqlValue>;
type Statement={
  bind(...values:SqlValue[]):Statement;
  all():Promise<QueryResult>;
  run():Promise<unknown>;
};
export type RunDatabase={
  prepare(sql:string):Statement;
  batch(queries:Statement[]):Promise<QueryResult[]>;
};
type TimedStep = {label:string;status:Stage['status'];elapsedMs:number|null};
export function trackRun(now=()=>performance.now()) {
  const start=now();
  let boundary=start, outcome:PreviewOutcome='error', reason='The preview stopped before a decision.';
  let model:string|null=null, billCheck:'passed'|'refused'|null=null;
  const starts=new Map<string,number>();
  const steps:TimedStep[]=[];
  return {
    observe(step:Stage) {
      const tick=now();
      if(step.status==='working') { starts.set(step.label,tick);boundary=tick;return; }
      const elapsedMs=step.status==='skipped'?null:Math.round(tick-(starts.get(step.label)??boundary));
      steps.push({label:step.label,status:step.status,elapsedMs});
      starts.delete(step.label);
      boundary=tick;
      const answered=step.facts?.find(([key])=>key==='AI model')?.[1];
      if(answered)model=answered;
      if(step.billCheck) billCheck=step.billCheck;
      if(step.outcome) {
        outcome=step.outcome;
        // The public feed retains the reason. Personal spending limits stay in chat.
        reason=outcome==='funds'?'The wallet needs more test USDC.':step.detail;
      }
    },
    finish() { return {outcome,reason,model,billCheck,elapsedMs:Math.round(now()-start),steps}; }
  };
}

type FinishedRun=ReturnType<ReturnType<typeof trackRun>['finish']>;
export const saveRun=(db:RunDatabase,run:FinishedRun)=>db.prepare(
  'INSERT INTO agent_runs (finished_ms,outcome,reason,bill_check,model,elapsed_ms,steps) VALUES (?,?,?,?,?,?,?)'
).bind(Date.now(),run.outcome,run.reason,run.billCheck,run.model,run.elapsedMs,JSON.stringify(run.steps)).run();

const pageSize=12;
export async function dashboardResponse(request:Request,db:RunDatabase|undefined) {
  const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
  if(request.method!=='GET') return reply({error:'Use GET.'},405);
  const before=new URL(request.url).searchParams.get('before');
  if(before!==null && (!/^[1-9]\d{0,15}$/.test(before)||!Number.isSafeInteger(Number(before)))) {
    return reply({error:'Invalid page.'},400);
  }
  if(!db) return reply({error:'The run log is unavailable.'},503);
  const feed='SELECT id, finished_ms, outcome, reason, receipt_hash FROM agent_runs';
  const page=(rows:Row[])=>({
    activity:rows.slice(0,pageSize),nextBefore:rows.length>pageSize?rows[pageSize-1].id:null
  });
  try {
    if(before) {
      const {results}=await db.prepare(feed+' WHERE id<? ORDER BY id DESC LIMIT ?').bind(Number(before),pageSize+1).all();
      return reply(page(results));
    }
    const [activity,checks,paid,latest]=await db.batch([
      db.prepare(feed+' ORDER BY id DESC LIMIT ?').bind(pageSize+1),
      db.prepare("SELECT count(CASE WHEN bill_check='passed' THEN 1 END) AS passed, count(CASE WHEN bill_check='refused' THEN 1 END) AS refused FROM agent_runs"),
      db.prepare('SELECT provider, amount_units, limit_units, receipt_hash, finished_ms FROM agent_runs WHERE receipt_hash IS NOT NULL ORDER BY id DESC'),
      db.prepare('SELECT id,finished_ms,outcome,reason,model,elapsed_ms,steps FROM agent_runs ORDER BY id DESC LIMIT 1')
    ]);
    const last=latest.results[0];
    return reply({...page(activity.results),checks:checks.results[0],purchases:paid.results,
      latest:last?{...last,steps:last.steps?JSON.parse(String(last.steps)):null}:null});
  } catch {return reply({error:'The run log is unavailable.'},503);}
}
