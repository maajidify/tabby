import {createPublicClient,http} from 'viem';
import {sepolia} from 'viem/chains';

export const client = createPublicClient({
  chain: sepolia, transport: http('https://ethereum-sepolia-rpc.publicnode.com', {timeout:10000,retryCount:1}), ccipRead:false
});
