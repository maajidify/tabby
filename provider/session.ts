import type {Facts} from '../agent/dialogue.ts';
import type {Memory} from '../agent/intent-policy.ts';

export async function sessionFor(request:Request){
  const cookie=request.headers.get('Cookie')??'';
  const prior=/(?:^|;\s*)__Host-tabby_session=([a-f0-9]{64})(?:;|$)/.exec(cookie)?.[1];
  const token=prior??(crypto.randomUUID()+crypto.randomUUID()).replaceAll('-','');
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));
  return {id:Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join(''),
    cookie:prior?null:'__Host-tabby_session='+token+'; Path=/; HttpOnly; Secure; SameSite=Strict'};
}
export async function history(db:any,session:string){
  const [recent,memory,refused]=await db.batch([
    db.prepare('SELECT message,outcome,facts,reply FROM chat_turns WHERE session=? ORDER BY id DESC LIMIT 8').bind(session),
    db.prepare('SELECT task,limit_usdc FROM chat_turns WHERE session=? AND task IS NOT NULL ORDER BY id DESC LIMIT 1').bind(session),
    db.prepare("SELECT facts FROM chat_turns WHERE session=? AND outcome='refused' ORDER BY id DESC LIMIT 1").bind(session)
  ]);
  const row=memory.results[0];
  return {turns:recent.results.reverse().map((r:any)=>({...r,facts:JSON.parse(r.facts)})),
    lastRefusal:refused.results[0]?JSON.parse(refused.results[0].facts):null,
    memory:{task:row?.task??null,limit:row?.limit_usdc??null} as Memory};
}
export function saveAnswer(db:any,session:string,id:number,answer:string){
  return db.prepare('UPDATE chat_turns SET reply=? WHERE session=? AND id=?').bind(answer,session,id).run();
}
export function saveTurn(db:any,session:string,message:string,memory:Memory|null,outcome:string,facts:Facts,answer:string,ticket?:string){
  return db.prepare('INSERT INTO chat_turns(session,message,task,limit_usdc,outcome,facts,reply,ticket,created_ms) VALUES(?,?,?,?,?,?,?,?,?)')
    .bind(session,message,memory?.task??null,memory?.limit??null,outcome,JSON.stringify(facts),answer,ticket??null,Date.now()).run();
}
