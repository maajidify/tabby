import {paymentRoute} from './payments.mjs';
import {proposalResponse} from './proposal.ts';

// The public invoice includes only Sepolia demo terms. Amounts are USDC base units.
const providerId = 'tabby.eth';
const payee = '0xcdb08382062ebae1678ac1a5962ee6386e9cd789';
const token = '0x1c7d4b196cb0c7b01d743fbc6116a902379c7238';
const lifetimeSeconds = 1800;
const jobPattern = /^caption-([1-9][0-9]{9})-[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;

export default {
  fetch(request, env = {}) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/payment/')) return paymentRoute(request,env).catch(()=>Response.json({error:'Payment store unavailable'},{status:503}));
    if (url.pathname === '/api/proposal') return proposalResponse(request,env);
    function json(value, status = 200) {
      return new Response(request.method === 'HEAD' ? null : JSON.stringify(value), {
        status,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
          'Access-Control-Allow-Origin': '*',
          ...(status === 405 ? { Allow: 'GET, HEAD' } : {})
        }
      });
    }

    if (request.method !== 'GET' && request.method !== 'HEAD') return json({error:'Use GET or HEAD'}, 405);
    // Cloudflare serves files from ui/dist first, including index.html at /.
    if (url.pathname !== '/invoice') return json({error:'Unknown endpoint'}, 404);
    if ([...url.searchParams.keys()].some(k => k !== 'jobId') || url.searchParams.getAll('jobId').length > 1) {
      return json({error:'Only one optional jobId is supported'}, 400);
    }

    const now = Math.floor(Date.now() / 1000);
    // Encoding issuance time in the public job ID keeps retries stable without a database.
    const jobId = url.searchParams.get('jobId') ?? `caption-${now}-${crypto.randomUUID()}`;
    const match = jobPattern.exec(jobId);
    if (!match || Number(match[1]) > now) return json({error:'Invalid job ID'}, 400);
    const expires = Number(match[1]) + lifetimeSeconds;
    if (expires <= now) return json({error:'Invoice expired'}, 410);
    return json({
      id: 'inv-' + jobId, jobId, providerId, chainId: 11155111,
      token, payee, amount: '25000000', expires
    });
  }
};
