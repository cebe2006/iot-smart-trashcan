const { getEnergyContract } = require("../src/contractClient");

async function main() {
  const { provider, contract } = await getEnergyContract();
  const address = await contract.getAddress();
  const code = await provider.getCode(address);

  console.log("Contract:", address);
  console.log("Code length:", code.length);
  console.log(code === "0x" ? "No contract at this address" : "Contract bytecode exists");
}

main().catch(console.error);