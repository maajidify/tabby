import {formatEther} from 'viem';
import {inputCap,quoteAbi,quoter,usdc,weth} from '../chain/uniswap.ts';
import type {PublicClient} from 'viem';

export async function quoteShortfall(client:PublicClient,amount:bigint){
  const blockNumber=await client.getBlockNumber({cacheTime:0});
  const results=await Promise.allSettled([100,500,3000,10000].map(async fee=>{
    const {result}=await client.simulateContract({address:quoter,abi:quoteAbi,functionName:'quoteExactOutputSingle',
      args:[{tokenIn:weth,tokenOut:usdc,amount,fee,sqrtPriceLimitX96:0n}],blockNumber});
    return result[0];
  }));
  const quotes=results.flatMap(r=>r.status==='fulfilled'&&r.value>0n?[r.value]:[]);
  if(!quotes.length)throw Error('No live Sepolia WETH quote');
  const best=quotes.reduce((a,b)=>a<b?a:b);
  return 'Estimated '+formatEther(best)+' test WETH, up to '+formatEther(inputCap(best))+
    ' with 1% slippage at block '+blockNumber+'. Pre-fund the Account with test USDC to continue.';
}
