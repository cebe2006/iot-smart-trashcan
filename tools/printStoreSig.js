const { getEnergyContract } = require("../src/contractClient");

async function main() {
  const { contract } = await getEnergyContract();
  const sigs = contract.interface.fragments
    .filter((f) => f.type === "function" && f.name === "storeData")
    .map((f) => f.format());

  console.log("storeData signatures:");
  console.log(sigs.join("\n"));
}

main().catch(console.error);