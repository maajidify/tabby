export const hashes = {
  rules:'0xdca23a5e8d7226e62c63fff7a67d39605ad71138ece83798b10b2f8790ad7ada',
  records:'0x20df42b143038db09dd660b9f0a2c87404007b9b09314fdb900da1f7940ec88e',
  swap:'0xf739dc9621c8c5fac32c07a2b211200d9db0feb3cc0e8e28dd2b84cd03305e3f',
  allowed:'0x5cdadd186be4d4ad446968234f80fbd29faca58f271741c9328f841f26bf645b',
  rejected:'0xab2bd4299f49bd18490080db12ca33f4835762f43696b76ef44948fc06ffa58d',
  paid:'0x5861ff9ad5bd81c1b21c784121f4fdf2ece0430cfcf2627e5f7ac325e26e9f80'
} as const;
export const explorer=(hash:string)=>'https://sepolia.etherscan.io/tx/'+hash;
