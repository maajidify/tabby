const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const hex=(v,chars)=>typeof v==='string'&&v.length===2+chars&&/^0x[0-9a-f]+$/i.test(v);
const states=['queued','submitted','verified','failed'];
const status=row=>({state:row.state,hash:row.hash,detail:row.detail,...(row.state==='prepared'?{digest:row.digest,anchor:row.anchor,deadline:row.deadline}:{})});
const now=()=>Math.floor(Date.now()/1000);

export async function reserveProposal(db,terms,decision) {
  const {job,invoice}=terms;
  const ticket=crypto.randomUUID();
  const text=JSON.stringify({job,invoice});
  const inserted=await db.prepare('INSERT OR IGNORE INTO payments(invoice,job,ticket,terms,decision,expires) VALUES(?,?,?,?,?,?)')
    .bind(invoice.id,job.id,ticket,text,JSON.stringify(decision),invoice.expires).run();
  // A proposal response grants a private review ticket only to its creating request.
  if(inserted.meta.changes!==1)throw Error('Invoice already reserved. Request a new invoice.');
  return ticket;
}

export async function paymentRoute(request,env){
  const db=env.PAYMENTS;
  if(!db)return json({error:'Settlement unavailable'},503);
  const path=new URL(request.url).pathname;
  if(request.method!=='POST')return json({error:'POST required'},405);
  if(!request.headers.get('Content-Type')?.startsWith('application/json'))return json({error:'JSON required'},415);
  const internal=path==='/api/payment/relay';
  if(internal){
    const token=request.headers.get('Authorization')??'';
    if(!/^Bearer [a-f0-9]{64}$/.test(token))return json({error:'Unauthorized'},401);
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token.slice(7)));
    if(Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')!==env.RELAY_TOKEN_SHA256)return json({error:'Unauthorized'},401);
  }else if(request.headers.get('Origin')!==new URL(request.url).origin)return json({error:'Same origin required'},403);
  const reader=request.body?.getReader();
  if(!reader)return json({error:'Missing body'},400);
  let size=0,text='';const decoder=new TextDecoder();
  for(;;){const {value,done}=await reader.read();if(done)break;
    size+=value.byteLength;if(size>3000){await reader.cancel();return json({error:'Body too large'},413);}
    text+=decoder.decode(value,{stream:true});
  }
  let body;try{body=JSON.parse(text+decoder.decode());}catch{return json({error:'Invalid JSON'},400);}
  if(!body||typeof body!=='object')return json({error:'Invalid request'},400);
  if(internal && body.action==='next'){
    const row=await db.prepare("SELECT * FROM payments WHERE state IN ('queued','submitted') ORDER BY CASE state WHEN 'submitted' THEN 0 ELSE 1 END,rowid LIMIT 1").first();
    return json({row});
  }
  if(typeof body.ticket!=='string'||!/^[a-f0-9-]{36}$/.test(body.ticket))return json({error:'Invalid ticket'},400);
  const row=await db.prepare('SELECT * FROM payments WHERE ticket=?').bind(body.ticket).first();
  if(!row)return json({error:'Unknown invoice'},404);
  if(internal && body.action==='reserveHash'){
    if(!hex(body.hash,64)||row.state!=='queued')return json({error:'Invoice is not queued'},409);
    await db.prepare("UPDATE OR IGNORE payments SET reserved_hash=? WHERE ticket=? AND state='queued' AND reserved_hash IS NULL")
      .bind(body.hash,body.ticket).run();
    const reservation=await db.prepare('SELECT reserved_hash FROM payments WHERE ticket=?').bind(body.ticket).first();
    return reservation.reserved_hash===body.hash?json({reserved:true}):json({error:'Another envelope owns this invoice'},409);
  }
  if(internal){
    if(!['submitted','verified','failed'].includes(body.state)||typeof body.detail!=='string'||body.detail.length>240)return json({error:'Invalid relay update'},400);
    if(body.state!=='failed'&&!hex(body.hash,64))return json({error:'Missing hash'},400);
    if(body.state!=='failed' && body.hash!==row.reserved_hash)return json({error:'Envelope not reserved'},409);
    if(row.hash&&row.hash!==body.hash)return json({error:'Hash conflict'},409);
    const previous=body.state==='verified'?'submitted':body.state==='submitted'?'queued':row.state;
    if(!['queued','submitted'].includes(previous))return json(status(row));
    await db.prepare('UPDATE payments SET state=?,hash=COALESCE(hash,?),detail=?,signature=CASE WHEN ? IN (\'verified\',\'failed\') THEN NULL ELSE signature END WHERE ticket=? AND state=?')
      .bind(body.state,body.hash??null,body.detail,body.state,body.ticket,previous).run();
  }else if(path==='/api/payment/status')return json(status(row));
  else if(path==='/api/payment/prepare'||path==='/api/payment/sign'){
    if(states.includes(row.state))return json(status(row));
    if(now()>=Math.min(row.expires,Number(env.PAYMENT_STOP_AT)||Infinity))return json({error:'Payment window closed'},410);
    if(path.endsWith('/prepare')){
      if(!hex(body.digest,64)||!/^\d{1,12}$/.test(body.anchor)||!Number.isSafeInteger(body.deadline)||
        body.deadline<=now()||body.deadline>row.expires || body.deadline>(Number(env.PAYMENT_STOP_AT)||Infinity))return json({error:'Invalid authorization terms'},400);
      if(row.digest&&row.digest!==body.digest)return json({error:'Invoice already bound to another authorization'},409);
      await db.prepare("UPDATE OR IGNORE payments SET digest=?,anchor=?,deadline=?,state='prepared' WHERE ticket=? AND state='review'")
        .bind(body.digest,body.anchor,body.deadline,body.ticket).run();
      const bound=await db.prepare('SELECT digest FROM payments WHERE ticket=?').bind(body.ticket).first();
      if(bound.digest!==body.digest)return json({error:'Authorization already reserved'},409);
    }else{
      if(!hex(body.signature,130)||row.state!=='prepared'||body.digest!==row.digest||now()>=row.deadline)return json({error:'No matching live authorization'},409);
      await db.prepare("UPDATE payments SET state='queued',signature=? WHERE ticket=? AND state='prepared'").bind(body.signature,body.ticket).run();
    }
  }else return json({error:'Unknown payment route'},404);
  return json(status(await db.prepare('SELECT * FROM payments WHERE ticket=?').bind(body.ticket).first()));
}
