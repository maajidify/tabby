// Uniswap's Ethereum Sepolia deployment table is linked in TECHSTACK.md.
import { encodeFunctionData, erc20Abi, parseAbi } from 'viem';
import type { Address } from 'viem';

import {account,weth,usdc} from './deployment.ts';
export {account,weth,usdc,router,quoter} from './deployment.ts';
export const invoice = 25_000_000n;
export const quoteAbi = parseAbi([
  'function quoteExactOutputSingle((address tokenIn,address tokenOut,uint256 amount,uint24 fee,uint160 sqrtPriceLimitX96)) returns (uint256 amountIn,uint160 sqrtPriceX96After,uint32 initializedTicksCrossed,uint256 gasEstimate)'
]);
export const swapAbi = parseAbi([
  'function exactOutputSingle((address tokenIn,address tokenOut,uint24 fee,address recipient,uint256 amountOut,uint256 amountInMaximum,uint160 sqrtPriceLimitX96)) payable returns (uint256 amountIn)'
]);

export function inputCap(quote: bigint) {
  return (quote * 101n + 99n) / 100n;
}

export function allowanceData(spender: Address, amount: bigint) {
  return encodeFunctionData({abi: erc20Abi, functionName: 'approve', args: [spender, amount]});
}

export function swapData(amountOut: bigint, amountInMaximum: bigint, fee: number) {
  return encodeFunctionData({abi: swapAbi, functionName: 'exactOutputSingle', args: [{
    tokenIn: weth, tokenOut: usdc, fee, recipient: account, amountOut, amountInMaximum, sqrtPriceLimitX96: 0n
  }]});
}
