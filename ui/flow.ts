import type {Stage} from '../agent/preview.ts';
import type {JobInput} from '../chain/discovery.ts';

export async function preview(job:JobInput,emit:(step:Stage)=>void,request=fetch) {
  const response=await request('/api/preview',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({task:job.task,budget:job.budget}),signal:AbortSignal.timeout(125000)});
  if(response.status===429)throw Error('Please try again in one minute.');
  if(!response.ok||!response.body)throw Error('The preview is unavailable.');
  const reader=response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer='';
  try {
    for(;;) {
      const {done,value}=await reader.read();
      if(done)throw Error('The preview stopped before finishing.');
      buffer+=value;
      let end;
      while((end=buffer.indexOf('\n'))!==-1) {
        const event=JSON.parse(buffer.slice(0,end));
        buffer=buffer.slice(end+1);
        if(event.error)throw Error('The preview could not finish.');
        if(event.step)emit(event.step);
        if(event.done===true)return event.terms??undefined;
      }
    }
  } finally {reader.releaseLock();}
}
