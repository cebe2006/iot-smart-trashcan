const crypto = require("crypto");
const { getEnergyContract } = require("../src/contractClient");

function sha256(str) {
  return crypto.createHash("sha256").update(str).digest("hex");
}

async function main() {
  const { contract } = await getEnergyContract();

  const originalData = {
    trashcanId: "TrashCan-01",
    distanceCm: 12,
    fillPercentage: 88,
    status: "Hampir Penuh",
    timestamp: "2026-12-03T05:00:00.000Z"
  };

  const originalHash = sha256(JSON.stringify(originalData));
  const tx = await contract.storeData(originalData.trashcanId, originalHash);
  await tx.wait();

  const lastIndex = (await contract.getCount()) - 1n;
  const storedRecord = await contract.getRecord(lastIndex);

  console.log("=== 1. DATA ASLI TERCATAT DI BLOCKCHAIN ===");
  console.log("Payload Asli :", JSON.stringify(originalData));
  console.log("Hash On-Chain:", storedRecord[1]);

  const modifiedData = { ...originalData, fillPercentage: 10, status: "Aman" };
  const modifiedHash = sha256(JSON.stringify(modifiedData));

  console.log("\n=== 2. SIMULASI MODIFIKASI DATA (TAMPERING) ===");
  console.log("Payload Diubah:", JSON.stringify(modifiedData));
  console.log("Hash Baru     :", modifiedHash);
  console.log("Hasil Validasi:", storedRecord[1] === modifiedHash ? "VALID" : "INVALID - DATA TELAH DIMODIFIKASI");
}

main().catch(console.error);