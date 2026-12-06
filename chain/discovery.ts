import {bytesToHex, decodeFunctionResult, encodeFunctionData, isAddress, namehash, parseAbi, zeroAddress} from 'viem';
import type {Hex, PublicClient} from 'viem';
import {sepolia} from 'viem/chains';
import {normalize, packetToBytes} from 'viem/ens';
import type {Job, Invoice} from '../agent/purchase.ts';

// Official ENS universal resolver proxy. Both provider records are read at the same Sepolia block.
const universal = sepolia.contracts.ensUniversalResolver.address;
const lookup = parseAbi(['function resolve(bytes name, bytes data) view returns (bytes, address)']);
const records = parseAbi(['function text(bytes32 node, string key) view returns (string)',
  'function addr(bytes32 node, uint256 coinType) view returns (bytes)']);
const coinType = 0x80000000n | BigInt(sepolia.id);

export async function resolveProvider(client: PublicClient, name: string) {
  if (await client.getChainId() !== sepolia.id) throw Error('Expected Sepolia for ENS discovery');
  const normalized = normalize(name);
  const node = namehash(normalized), wire = bytesToHex(packetToBytes(normalized));
  const blockNumber = await client.getBlockNumber({cacheTime:0});
  const resolve = async (data: Hex) => {
    const [result] = await client.readContract({address:universal, abi:lookup, functionName:'resolve',
      args:[wire,data], blockNumber});
    return result;
  };
  const [text, address] = await Promise.all([
    resolve(encodeFunctionData({abi:records,functionName:'text',args:[node,'com.tabby.invoice']})),
    resolve(encodeFunctionData({abi:records,functionName:'addr',args:[node,coinType]}))
  ]);
  const endpoint = decodeFunctionResult({abi:records,functionName:'text',data:text});
  const payee = decodeFunctionResult({abi:records,functionName:'addr',data:address});
  if (!isAddress(payee) || payee.toLowerCase() === zeroAddress) throw Error('Missing Sepolia ENS payment address');
  if (!URL.canParse(endpoint)) throw Error('Missing or invalid invoice endpoint');
  const url = new URL(endpoint);
  if (url.protocol !== 'https:' || url.username || url.password || url.hash) throw Error('Expected an HTTPS invoice endpoint');
  return {endpoint, payee, blockNumber};
}

export type JobInput = Omit<Job,'provider'|'id'> & {id?:string; provider:{id:string;service:string}};

export async function discoverPurchase(client: PublicClient, input: JobInput, request = fetch) {
  if (!input.provider?.id || typeof input.provider.service !== 'string' || typeof input.task !== 'string') {
    throw Error('Supply the task, budget, provider ENS name and service');
  }
  const {endpoint,payee,blockNumber} = await resolveProvider(client,input.provider.id);
  const url = new URL(endpoint);
  if (input.id !== undefined) url.searchParams.set('jobId',input.id);
  const response = await request(url,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});
  if (!response.ok) throw Error('Invoice endpoint returned HTTP '+response.status);
  const invoice: Invoice = await response.json();
  if (!invoice || !isAddress(invoice.payee ?? '') || invoice.payee.toLowerCase() !== payee.toLowerCase()) {
    throw Error('Invoice payee differs from the Sepolia ENS address');
  }
  const job: Job = {id:input.id ?? invoice.jobId,task:input.task,budget:input.budget,
    provider:{id:input.provider.id,service:input.provider.service,endpoint,payee}};
  return {job,invoice,blockNumber};
}
