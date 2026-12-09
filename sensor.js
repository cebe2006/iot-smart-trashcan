const mqtt = require("mqtt");
const crypto = require("crypto");

const client = mqtt.connect("mqtt://broker.hivemq.com");
const TOPIC_TRASHCAN = "smarttrashcan/data";

const bins = [
  { id: "TrashCan-01", jarak: 72 },
  { id: "TrashCan-02", jarak: 35 },
  { id: "TrashCan-03", jarak: 14 },
  { id: "TrashCan-04", jarak: 85 },
  { id: "TrashCan-05", jarak: 48 },
];

client.on("connect", () => {
  console.log("Simulasi 5 Smart Trash Can terhubung ke MQTT Broker...");

  setInterval(() => {
    bins.forEach((bin, idx) => {
      // Simulasi sampah bertambah bertahap; jika sudah penuh (<12 cm), di-reset seolah sudah diangkat petugas
      bin.jarak -= Math.floor(Math.random() * 6) + 2;
      if (bin.jarak < 10) {
        bin.jarak = 85 - idx * 5;
      }

      const kapasitas = Math.min(100, Math.max(0, Math.round(((100 - bin.jarak) / 90) * 100)));
      const status = kapasitas >= 80 ? "Penuh" : kapasitas >= 60 ? "Hampir Penuh" : "Aman";

      const rawData = {
        trashCanId: bin.id,
        jarak: bin.jarak,
        kapasitas: kapasitas,
        status: status,
        waktu: new Date().toISOString(),
      };

      const dataString = JSON.stringify(rawData);
      const hash = crypto.createHash("sha256").update(dataString).digest("hex");

      const payload = JSON.stringify({
        data: rawData,
        hash: hash,
      });

      client.publish(TOPIC_TRASHCAN, payload, () => {
        console.log(`[${bin.id}] Kapasitas: ${kapasitas}% | Jarak: ${bin.jarak} cm | Status: ${status}`);
      });
    });
    console.log("--------------------------------------------------");
  }, 6000);
});

client.on("error", (err) => {
  console.error("Koneksi sensor error:", err);
});
