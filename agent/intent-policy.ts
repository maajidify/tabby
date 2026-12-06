import {isAddress} from 'viem';
import type {Intent} from './dialogue.ts';

export type Memory={task:string|null;limit:string|null};
const refusal=(reason:string)=>({kind:'refused',reason} as const);
const wrongToken=/(?<![\p{L}\p{N}.])(\d+(?:\.\d+)?)\s+(?:test\s+)?(WETH|ETH|DAI|USDT|WBTC|BTC|SOL|EURC)(?![\p{L}\p{N}])/iu;
const targets=(text:string)=>text.match(/0x[0-9a-f]{40}\b|\b[\p{L}\p{N}_-]+(?:\.[\p{L}\p{N}_-]+)*\.eth\b/giu)??[];
export function checkIntent(intent:Intent,message:string,prior:Memory){
  if(intent.intent==='question'||intent.intent==='chitchat')return {kind:intent.intent} as const;
  if(intent.intent==='lookup')return {kind:'lookup'} as const;
  const currency=intent.currency?.trim().toUpperCase();
  const quotedToken=wrongToken.exec(message);
  if((currency&&currency!=='USDC')||quotedToken)return {
    ...refusal('Tabby can only pay in test USDC.'),currency:quotedToken?.[2].toUpperCase()??currency,
    requested:quotedToken?.[0]
  };
  if(intent.intent==='refuse')return refusal('This seller offers English captions only.');
  const task=intent.task?.trim()||prior.task;
  if(!task)return {kind:'need_task',reason:'A caption task is missing.'} as const;
  const budget=intent.budget_usdc;
  const limit=budget===null?prior.limit:String(budget);
  if(!limit)return {kind:'need_budget',task,reason:'A purchase needs a spending limit in test USDC.'} as const;
  const decimal=/^(\d{1,16})(?:\.(\d{1,6}))?$/.exec(limit);
  if(!decimal||Number(limit)<=0||Number(limit)>Number.MAX_SAFE_INTEGER/1e6)return {
    kind:'need_budget',task,reason:'Use a positive USDC limit with up to six decimals.'} as const;
  // A model can suggest a limit. New spending authority needs evidence in the user's message.
  const quoted=[...message.matchAll(/(?<![\p{L}\p{N}.+-])(\d+(?:,\d{3})*(?:\.\d+)?)\s*(?:test\s+)?USDC\b/giu)];
  const limits=[...message.matchAll(/\b(?:budget(?:\s+limit)?|limit|cap|maximum|max|up to|at most|no more than)\s*(?:(?:of|is|to)\s+)?[:=]?\s*(\d+(?:,\d{3})*(?:\.\d+)?)(?![\d.]|\s*[- ]?(?:seconds?|minutes?|hours?|days?|videos?|words?)\b)/giu)];
  const bare=prior.task&&/^(\d+(?:\.\d+)?)$/.exec(message.trim());
  const evidence=[...quoted,...limits,...(bare?[bare]:[])].map(m=>Number(m[1].replaceAll(',','')));
  if(evidence.some(n=>n!==Number(limit)))return {
    kind:'need_budget',task,reason:'Please confirm one spending limit in test USDC.'} as const;
  if(limit!==prior.limit&&!evidence.includes(Number(limit)))return {
    kind:'need_budget',task,reason:'Please confirm the proposed USDC limit in digits.'} as const;
  const units=BigInt(decimal[1])*1000000n+BigInt((decimal[2]??'').padEnd(6,'0'));
  return {kind:'purchase',task,limit,units:String(units),hints:[...new Set([...targets(message),...(intent.payee_hint?[intent.payee_hint]:[])])]} as const;
}
export function matchesPayee(hints:readonly string[],name:string,payee:string){
  return hints.every(h=>h.toLowerCase()===name.toLowerCase()||(isAddress(h,{strict:false})&&h.toLowerCase()===payee.toLowerCase()));
}
