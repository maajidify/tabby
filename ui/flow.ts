import {createPublicClient, formatUnits, http} from 'viem';
import {sepolia} from 'viem/chains';
import {resolveProvider} from '../chain/discovery.ts';
import {policy} from '../agent/policy.ts';
import type {JobInput} from '../chain/discovery.ts';
import type {Invoice} from '../agent/purchase.ts';

const client = createPublicClient({
  chain: sepolia,
  transport: http('https://ethereum-sepolia-rpc.publicnode.com', {timeout: 10000, retryCount: 1}),
  ccipRead: false
});
export type Stage = {label: string; detail: string; status: 'working' | 'pass' | 'fail'};
export async function preview(input: JobInput, emit: (stage: Stage) => void,
  lookup = (name: string) => resolveProvider(client, name), request = fetch) {
  let label = 'ENS discovery';
  try {
    emit({label, status:'working', detail:'Reading endpoint and payment address…'});
    const {endpoint,payee,blockNumber} = await lookup(input.provider.id);
    emit({label, status:'pass', detail:`${input.provider.id} at block ${blockNumber}\n${endpoint}\n${payee}`});
    label = 'Provider invoice';
    emit({label, status:'working', detail:'Requesting a fresh quote…'});
    const response = await request(endpoint, {redirect:'error', credentials:'omit', cache:'no-store', signal:AbortSignal.timeout(15000)});
    if (!response.ok) throw Error('Invoice endpoint returned HTTP '+response.status);
    const invoice: Invoice = await response.json();
    if (!invoice || typeof invoice.id !== 'string') throw Error('The provider returned an invalid invoice');
    emit({label, status:'pass', detail:invoice.id});
    label = 'Purchase checks';
    const job = {...input, id:invoice.jobId, provider:{...input.provider,endpoint,payee}};
    const refusal = policy(job,invoice);
    if (refusal) {
      emit({label, status:'fail', detail:refusal});
      emit({label:'Policy decision',status:'fail',detail:'Refused. '+refusal+'.'});
      return;
    }
    emit({label,status:'pass',detail:`Provider, Sepolia chain, USDC token and payee match. Quote expires at ${new Date(invoice.expires*1000).toLocaleTimeString()}.\n${formatUnits(BigInt(invoice.amount),6)} USDC quoted · ${formatUnits(BigInt(input.budget),6)} USDC limit.`});
    emit({label:'Policy decision',status:'pass',detail:'Eligible for owner review. This preview leaves the invoice unpaid.'});
  } catch (error) {
    const reason = error instanceof Error && error.message.length < 160 ? error.message : 'The live lookup failed. Try again.';
    emit({label,status:'fail',detail:reason});
    emit({label:'Policy decision',status:'fail',detail:'Stopped. The required information could not be verified.'});
  }
}
