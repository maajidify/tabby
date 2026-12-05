// Uniswap's Ethereum Sepolia deployment table is linked in TECHSTACK.md.
import { encodeFunctionData, erc20Abi, parseAbi } from 'viem';
import type { Address } from 'viem';

export const account = '0x3C4a96563C916C35eE2EA483e693749AE573Ce45';
export const weth = '0xfff9976782d46cc05630d1f6ebab18b2324d6b14';
export const usdc = '0x1c7d4b196cb0c7b01d743fbc6116a902379c7238';
export const router = '0x3bFA4769FB09eefC5a80d6E87c3B9C650f7Ae48E';
export const quoter = '0xEd1f6473345F45b75F8179591dd5bA1888cf2FB3';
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
