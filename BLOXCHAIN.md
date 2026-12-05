# Governed Account integration

Use the official BasicFactory to mint a BasicAccount clone on Ethereum Sepolia. The owner submits the mint. Derive the Account address from the receipt and check its owner and factory provenance before funding. Use the SDK’s network-aware mint gas helper because Sepolia has its own catalog override. [Official setup guide](https://github.com/PracticalParticle/Bloxchain-Protocol/blob/main/docs/getting-started.md) · [Address and gas catalog](https://github.com/PracticalParticle/Bloxchain-Protocol/blob/main/official-deployed-addresses.json)

BasicAccount’s documented direct timelock floor is one day. Signed approval flows have separate signer and broadcaster requirements. During step 2, verify which permitted operations can execute under preconfigured authority. Keep the owner key outside the agent runtime. If the desired flow requires an owner signature during a purchase, report that dependency and revise the demo before claiming autonomy. [Protocol overview](https://github.com/PracticalParticle/Bloxchain-Protocol)

An ERC-20 payment targets the token contract. Restricting that contract or selector alone does not bind the payee encoded in its arguments. Use a known disallowed contract target for the rejection demonstration and verify the revert reason. The maximum invoice amount is an offchain agent rule unless separately proven onchain.
