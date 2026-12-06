import test from 'node:test';
import assert from 'node:assert/strict';
import provider from '../provider/worker.mjs';
import {policy} from '../agent/purchase.ts';

const origin = 'https://tabby.golnk.in';
const get = (path: string) => provider.fetch(new Request(origin + path));

test('quote matches the owner-approved demo terms and survives retries', async () => {
  const quote = get('/invoice');
  assert.equal(quote.status,200);
  assert.match(quote.headers.get('content-type')!,/application\/json/);
  const invoice = await quote.json();
  const job = {id:invoice.jobId,task:'Caption a demo',budget:'25000000',provider:{
    id:'tabby.eth',service:'English captions',payee:'0xcdb08382062ebae1678ac1a5962ee6386e9cd789'
  }};
  assert.equal(invoice.amount,'25000000');
  assert.equal(policy(job,invoice),undefined);
  assert.ok(policy({...job,budget:'5000000'},invoice));
  assert.deepEqual(await get('/invoice?jobId='+invoice.jobId).json(),invoice);
  assert.notEqual((await get('/invoice').json()).jobId,invoice.jobId);
});

test('endpoint rejects expired IDs, alternate terms and unsupported methods', async () => {
  const id='caption-1000000000-00000000-0000-4000-8000-000000000000';
  assert.equal(get('/invoice?jobId='+id).status,410);
  for(const query of ['jobId=', 'jobId=a&jobId=b','amount=1','payee=other']) assert.equal(get('/invoice?'+query).status,400);
  assert.equal(get('/unknown').status,404);
  assert.equal(provider.fetch(new Request(origin+'/invoice',{method:'POST'})).status,405);
  assert.equal(await provider.fetch(new Request(origin+'/invoice',{method:'HEAD'})).text(),'');
  assert.equal((await get('/invoice')).headers.get('cache-control'),'no-store');
});

test('demo settings accept a YouTube share or watch link and otherwise keep the poster', async () => {
  const id = 'aB3_5-7890Z';
  const config = (value?: string) => provider.fetch(new Request(origin+'/api/demo-video'), {DEMO_VIDEO_URL:value}).json();
  for (const url of ['https://youtu.be/'+id+'?si=example', 'https://www.youtube.com/watch?v='+id, 'https://youtube.com/shorts/'+id]) {
    assert.deepEqual(await config(url), {videoId:id});
  }
  for (const url of [undefined, '', 'https://youtube.com.example/watch?v='+id, 'https://youtu.be/bad', 'http://youtu.be/'+id]) {
    assert.deepEqual(await config(url), {videoId:null});
  }
  assert.equal(provider.fetch(new Request(origin+'/api/demo-video',{method:'POST'})).status,405);
});

test('the public Worker retires signing before accessing payment credentials',async()=>{
  for(const action of ['prepare','sign']){
    const response=await provider.fetch(new Request(origin+'/api/payment/'+action,{method:'POST',
      headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({ticket:'previous-review'})}));
    assert.equal(response.status,410);
    assert.match((await response.json()).error,/only reviews bills and receipts/);
  }
});
