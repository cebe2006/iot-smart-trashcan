const hre = require("hardhat");

async function main() {
  const EnergyData = await hre.ethers.getContractFactory("EnergyData");
  const energyData = await EnergyData.deploy();

  await energyData.waitForDeployment();
  const address = await energyData.getAddress();

  console.log("EnergyData deployed to:", address);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});