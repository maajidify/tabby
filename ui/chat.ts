import {makeJob} from './job.ts';
import type {JobInput} from '../chain/discovery.ts';

type RequestTerms = {task:string;limit:string};
type Parsed = {job:JobInput;terms:RequestTerms;reused:boolean} | {question:string;task:string};
const budgetQuestion='How much can you spend? Try “max 25 USDC”.';
const taskQuestion='What needs captions? Try “caption my product demo”.';
export const isReceiptRequest=(text:string)=>/^(check the earlier payment|trace settled payment)$/i.test(text.trim());
const rerun=/^(go|again|retry)$/i;
const budgetHint=/[€$£]|[\d.]\s*(?:usdc|usdt|usd|dollars?|eth|weth)\b|\b(?:usdc|usdt|usd|dollars?|eth|weth)$|\b(?:max(?:imum)?|budget|spend|limit)\s*(?:[=:]|[-+.\d]|$)/i;
const budgetMarker=/(?:^|\s)(?:max(?:imum)?(?:\s+spend)?|budget(?:\s+of)?|up\s+to|for)\s*$/i;

// An explicit but malformed limit always needs clarification, even with prior context.
export function parseChat(message:string, pendingTask='', last?:RequestTerms):Parsed {
  const input=message.trim().replace(/[.!?]+$/,'').trim();
  const parts=/(?:^|\s)(\d+(?:\.\d+)?)\s+USDC$/i.exec(input);
  const prefix=parts?input.slice(0,parts.index).trim().replace(budgetMarker,'').replace(/[,;:]$/,'').trim():'';
  const ambiguous=parts && (budgetHint.test(prefix)||/(?:[-+–—/$£€]|\d\s*(?:or|to|and))\s*$/i.test(prefix));
  if(ambiguous || (!parts && !rerun.test(input) && budgetHint.test(input))){
    const candidate=input.split(/[,;]|\b(?:max(?:imum)?|budget|up\s+to)\b/i)[0].trim();
    return {question:budgetQuestion,task:pendingTask||(!budgetHint.test(candidate)&&!/^[-+.\d]/.test(candidate)?candidate:'')};
  }
  const request=parts?prefix:input;
  const repeat=rerun.test(request);
  const task=repeat?(last?.task||pendingTask):request||pendingTask||last?.task;
  if(!task)return {question:taskQuestion,task:''};
  const limit=parts?.[1]??last?.limit;
  if(!limit)return {question:budgetQuestion,task};
  try {
    const job=makeJob(task,limit,'tabby.eth');
    return {job,terms:{task:job.task,limit},reused:repeat||!parts};
  } catch {return {question:budgetQuestion,task};}
}

// Older tabs saved the conversation but not the parsed request. Only recover turns
// that actually started discovery, including a budget supplied in a second turn.
export function lastPreviewFromHistory(rows:{id:string;user?:boolean;text?:string}[]):RequestTerms|undefined {
  const ids=new Set(rows.map(row=>row.id));
  let pending='',last;
  for(const row of rows){
    if(!row.user || !row.text || /^(approve|decline)$/i.test(row.text) || isReceiptRequest(row.text))continue;
    const result=parseChat(row.text,pending);
    if('question' in result){pending=result.task;continue;}
    if(ids.has(row.id+'ENS discovery'))last=result.terms;
    pending='';
  }
  return last;
}
