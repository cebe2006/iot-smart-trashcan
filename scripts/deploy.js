const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

async function main() {
  const EnergyData = await hre.ethers.getContractFactory("EnergyData");
  const energyData = await EnergyData.deploy();

  await energyData.waitForDeployment();
  const address = await energyData.getAddress();

  const configPath = path.join(__dirname, "..", "config", "contractInfo.json");
  const config = {
    address,
    abiPath: "artifacts/contracts/EnergyData.sol/EnergyData.json",
    networkUrl: "http://127.0.0.1:8545",
  };

  fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
  console.log("EnergyData deployed to:", address);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});