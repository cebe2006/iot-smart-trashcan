const { getEnergyContract } = require("../src/contractClient");

async function main() {
  const { provider, contract } = await getEnergyContract();
  const address = await contract.getAddress();
  const network = await provider.getNetwork();
  const code = await provider.getCode(address);
  const blockNumber = await provider.getBlockNumber();
  const count = await contract.getCount();

  console.log("chainId:", Number(network.chainId));
  console.log("Contract:", address);
  console.log("Code length:", code.length);
  console.log("Block:", blockNumber);
  console.log("getCount():", Number(count));

  if (count > 0n) {
    const lastIndex = count - 1n;
    const lastRecord = await contract.getRecord(lastIndex);
    console.log(`getRecord(${lastIndex}):`, lastRecord);
  }
}

main().catch(console.error);