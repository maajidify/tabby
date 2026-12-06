import {makeJob} from './job.ts';
import type {JobInput} from '../chain/discovery.ts';

type Parsed = {job:JobInput} | {question:string;task:string};
const budgetQuestion='What is your maximum spend? Give one limit, for example “max 25 USDC”.';

// Accept a single decimal USDC limit at the end. Never infer a ceiling from other numbers.
export function parseChat(message:string, pendingTask=''):Parsed {
  const input=message.trim().replace(/[.!?]$/,'').trim();
  const parts=/^(?:(.*?)\s+)?(?:(?:max(?:imum)?(?:\s+spend)?|budget(?:\s+of)?|up\s+to)\s+)?(\d+(?:\.\d+)?)\s+USDC$/is.exec(input);
  const prefix=(parts?.[1]??'').replace(/[,;:]$/,'').trim();
  const task=prefix||pendingTask;
  const cleanTask=(input.split(/[,;]|\b(?:max(?:imum)?|budget|up\s+to)\b/i)[0]??'').trim();
  if (!parts || /\b(?:USDC|maximum|max|budget|up\s+to)\b|[€$£]|\d\s*(?:[-–—/]|or|to|and)\s*$/i.test(prefix)) {
    return {question:budgetQuestion,task:pendingTask||(!/\bUSDC\b|^[\d.$+-]/i.test(cleanTask)?cleanTask:'')};
  }
  if(!task) return {question:'What would you like captioned? Include the limit with your request, for example “caption my product demo, max 25 USDC”.',task:''};
  try {return {job:makeJob(task,parts[2],'tabby.eth')};}
  catch {return {question:budgetQuestion,task};}
}
