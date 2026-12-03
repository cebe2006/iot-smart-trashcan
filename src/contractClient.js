const fs = require("fs");
const path = require("path");
const { ethers } = require("ethers");

async function getEnergyContract() {
  const rootDir = path.join(__dirname, "..");
  const configPath = path.join(rootDir, "config", "contractInfo.json");
  const config = JSON.parse(fs.readFileSync(configPath, "utf8"));

  const abiFullPath = path.join(rootDir, config.abiPath);
  const artifact = JSON.parse(fs.readFileSync(abiFullPath, "utf8"));

  const provider = new ethers.JsonRpcProvider(config.networkUrl);
  const signer = await provider.getSigner(0);
  const contract = new ethers.Contract(config.address, artifact.abi, signer);

  return { provider, signer, contract, config };
}

module.exports = { getEnergyContract };