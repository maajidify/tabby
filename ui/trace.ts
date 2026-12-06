import {decodeFunctionData, erc20Abi, parseEventLogs, recoverAddress} from 'viem';
import {basicAccountAbi} from '@bloxchain/sdk/abi';
import {account,usdc} from '../chain/uniswap.ts';
import {client} from '../chain/public.ts';
import type {Stage} from '../agent/preview.ts';
import {hashes} from './receipts.ts';

const owner='0xcdb08382062ebae1678ac1a5962ee6386e9cd789';
const relay='0x04eb2f9a9cddb66ca0c2767609b6f7d84757301f';
function requireEvidence(condition:boolean) {
  if(!condition)throw Error('The Sepolia evidence differs from the recorded job.');
}
export async function traceSettlement(emit:(s:Stage)=>void) {
  let label='Fund shortfall';
  try {
    emit({label,status:'working',detail:'Checking the receipt from the earlier trade…'});
    requireEvidence(await client.getChainId()===11155111);
    const swap=await client.getTransactionReceipt({hash:hashes.swap});
    const transfers=parseEventLogs({abi:erc20Abi,eventName:'Transfer',logs:swap.logs.filter(log=>log.address.toLowerCase()===usdc)});
    requireEvidence(swap.status==='success'&&transfers.some(t=>t.args.to.toLowerCase()===account.toLowerCase()&&t.args.value===5010000n));
    emit({label,status:'pass',detail:'Uniswap added the missing 5.01 test USDC.',facts:[['Sepolia block',String(swap.blockNumber)]]});
    label='Owner signs';
    emit({label,status:'working',detail:'Checking who signed the earlier payment…'});
    const tx=await client.getTransaction({hash:hashes.paid});
    requireEvidence(tx.to?.toLowerCase()===account.toLowerCase()&&tx.from.toLowerCase()===relay);
    const handler=decodeFunctionData({abi:basicAccountAbi,data:tx.input});
    if(handler.functionName!=='requestAndApproveExecution')throw Error('Unexpected payment handler.');
    const meta=handler.args[0];
    requireEvidence((await recoverAddress({hash:meta.message,signature:meta.signature})).toLowerCase()===owner);
    const call=decodeFunctionData({abi:erc20Abi,data:meta.data});
    requireEvidence(meta.txRecord.params.target.toLowerCase()===usdc && call.functionName==='transfer' &&
      call.args[0].toLowerCase()===owner && call.args[1]===25000000n);
    emit({label,status:'pass',detail:'The owner signed the payment for 25 test USDC.'});
    label='Pay provider';
    emit({label,status:'working',detail:'Checking whether the wallet sent the payment…'});
    const receipt=await client.getTransactionReceipt({hash:hashes.paid});
    requireEvidence(receipt.status==='success' && receipt.transactionHash===hashes.paid);
    emit({label,status:'pass',detail:'The network confirmed the payment.',facts:[['Sepolia block',String(receipt.blockNumber)]]});
    label='Verify payment';
    emit({label,status:'working',detail:'Checking the amount and who received it…'});
    const block=await client.getBlock({blockNumber:receipt.blockNumber});
    requireEvidence(block.hash===receipt.blockHash);
    const payments=parseEventLogs({abi:erc20Abi,eventName:'Transfer',logs:receipt.logs.filter(log=>log.address.toLowerCase()===usdc)});
    requireEvidence(payments.some(p=>p.args.from.toLowerCase()===account.toLowerCase() &&
      p.args.to.toLowerCase()===owner&&p.args.value===25000000n));
    emit({label,status:'pass',detail:'The seller received exactly 25 test USDC from the wallet.'});
  } catch { emit({label,status:'fail',detail:'Tabby could not verify this step. Check the receipt again.'}); }
}
