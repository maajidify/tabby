import type {Stage} from '../agent/preview.ts';

export async function sendChat(message:string,emit:(step:Stage)=>void,request=fetch) {
  const response=await request('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},
    credentials:'same-origin',body:JSON.stringify({message}),signal:AbortSignal.timeout(240000)});
  if(response.status===429)throw Error('Please try again in one minute.');
  if(!response.ok||!response.body)throw Error('Chat is unavailable.');
  const reader=response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer='';
  try {
    for(;;) {
      const {done,value}=await reader.read();
      if(done)throw Error('The reply stopped before finishing.');
      buffer+=value;
      let end;
      while((end=buffer.indexOf('\n'))!==-1) {
        const event=JSON.parse(buffer.slice(0,end));
        buffer=buffer.slice(end+1);
        if(event.step)emit(event.step);
        if(event.done===true)return event;
      }
    }
  } finally {reader.releaseLock();}
}
