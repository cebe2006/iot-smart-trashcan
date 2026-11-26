const hre = require("hardhat");

async function main() {
  // Ganti alamat di bawah ini dengan alamat EnergyData deployed to: 0x... dari terminal kamu
  const contractAddress = "0x5FbDB2315678afecb367f032d93F642f64180aa3";

  const EnergyData = await hre.ethers.getContractFactory("EnergyData");
  const energyData = EnergyData.attach(contractAddress);

  const tx = await energyData.storeData(
    "sensor-001",
    "5ef10b04607b84cbc14a9d379a5b18208d2122c9d3e4991fec7a8ef7278753b0"
  );
  console.log("tx sent:", tx.hash);

  await tx.wait();
  console.log("tx mined");

  const record = await energyData.getRecord(0);
  console.log("record[0]:", record);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});