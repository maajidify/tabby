import { ens_normalize } from '@adraffy/ens-normalize';
import type { JobInput } from '../chain/discovery.ts';

export function makeJob(task: string, amount: string, name: string): JobInput {
  if (!task.trim()) throw new Error('Describe the captioning task.');
  // Convert decimal text directly so fractional USDC never passes through a float.
  const parts = /^(\d{1,78})(?:\.(\d{1,6}))?$/.exec(amount.trim());
  if (!parts) throw new Error('Enter a USDC amount with up to six decimal places.');
  const budget = BigInt(parts[1]) * 1_000_000n + BigInt((parts[2] ?? '').padEnd(6, '0'));
  if (budget <= 0n || budget >= 2n ** 256n) throw new Error('Enter a positive budget within the USDC transfer limit.');
  let provider: string;
  try { provider = ens_normalize(name.trim()); } catch { throw new Error('Enter a valid provider ENS name.'); }
  // The current purchase policy accepts ASCII provider IDs up to 96 characters.
  if (!/^[\w.-]{1,96}$/.test(provider) || !provider.endsWith('.eth') || !provider.slice(0,-4)) {
    throw new Error('Enter a .eth provider name supported by the purchase CLI.');
  }
  return { task: task.trim(), budget: budget.toString(), provider: { id: provider, service: 'English captions' } };
}
