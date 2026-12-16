const crypto = require("crypto");
const mqtt = require("mqtt");
const { getEnergyContract } = require("./src/contractClient");

const MQTT_URL = process.env.MQTT_URL || "mqtt://broker.hivemq.com";
const TOPIC = "smarttrashcan/data";

let txQueue = Promise.resolve();

function enqueueTx(taskFn) {
  const next = txQueue.then(() => taskFn());
  txQueue = next.catch(() => {});
  return next;
}

async function main() {
  const { contract } = await getEnergyContract();

  async function storeHashOnChain(deviceId, dataHash) {
    return enqueueTx(async () => {
      const tx = await contract.storeData(String(deviceId), String(dataHash));
      const receipt = await tx.wait();
      console.log("Stored on-chain:", {
        deviceId,
        dataHash,
        txHash: receipt.hash,
      });
      return receipt;
    });
  }

  const client = mqtt.connect(MQTT_URL);

  client.on("connect", () => {
    console.log("Processor connected to MQTT broker");
    client.subscribe(TOPIC);
  });

  client.on("message", async (topic, payloadBuffer) => {
    try {
      const raw = payloadBuffer.toString();
      const parsed = JSON.parse(raw);
      const sensorData = parsed.data || parsed;
      const deviceId = sensorData.trashCanId || sensorData.trashcanId || sensorData.deviceId || "TrashCan-01";
      const computedHash = crypto
        .createHash("sha256")
        .update(JSON.stringify(sensorData))
        .digest("hex");
      const dataHash = parsed.hash || computedHash;

      if (parsed.hash && parsed.hash !== computedHash) {
        console.warn("Hash mismatch detected for", deviceId);
      }

      console.log("Received:", sensorData);
      console.log("SHA256:", dataHash);

      await storeHashOnChain(deviceId, dataHash);
    } catch (err) {
      console.error("Error processing message:", err.message || err);
    }
  });
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
