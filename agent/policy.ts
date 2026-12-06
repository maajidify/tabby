import type {Job, Invoice} from './purchase.ts';
import {usdc} from '../chain/deployment.ts';

const validId = (v: unknown) => typeof v==='string' && /^[\w.-]{1,96}$/.test(v);
const units = (s: unknown) => typeof s==='string' && /^[1-9][0-9]{0,77}$/.test(s) && BigInt(s)<2n**256n;
const address = (s: unknown) => typeof s==='string' && /^0x[0-9a-f]{40}$/i.test(s) && !/^0x0{40}$/i.test(s);

// Discovery supplies the expected payee independently of the provider invoice.
export function policy(job: Job, invoice: Invoice, now = Date.now()): string | undefined {
  if (!validId(job.id) || !validId(job.provider.id) || !validId(invoice.id) || invoice.jobId!==job.id ||
      invoice.providerId!==job.provider.id) return 'Invoice identity mismatch';
  if (!address(job.provider.payee) || !address(invoice.payee) || invoice.payee.toLowerCase()!==job.provider.payee.toLowerCase()) return 'Payee mismatch';
  if (invoice.chainId!==11155111 || typeof invoice.token!=='string' || invoice.token.toLowerCase()!==usdc) return 'Unexpected chain or token';
  if (!units(invoice.amount) || !units(job.budget)) return 'Invalid base-unit amount';
  if (BigInt(invoice.amount)>BigInt(job.budget)) return 'Invoice exceeds job budget';
  if (!Number.isSafeInteger(invoice.expires) || invoice.expires<=Math.floor(now/1000)) return 'Invoice expired';
}
