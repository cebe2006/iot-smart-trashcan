const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const mqtt = require("mqtt");
const { getEnergyContract } = require("./src/contractClient");

const PORT = 3000;

const binLocations = {
  "TrashCan-01": { name: "Lobby Utama - Gedung A", zone: "Zona A", order: 1 },
  "TrashCan-02": { name: "Food Court - Lantai 1", zone: "Zona B", order: 2 },
  "TrashCan-03": { name: "Koridor Timur - Lantai 2", zone: "Zona C", order: 3 },
  "TrashCan-04": { name: "Area Taman & Parkir", zone: "Zona D", order: 4 },
  "TrashCan-05": { name: "Auditorium & Ruang Seminar", zone: "Zona E", order: 5 },
};

const liveBins = {
  "TrashCan-01": { deviceId: "TrashCan-01", location: binLocations["TrashCan-01"].name, zone: "Zona A", routeOrder: 1, distance: 72, fillPercentage: 31, status: "Aman", lastUpdated: "-", prevPct: 31, prevTs: Date.now() - 6000, ratePerMin: 4.5, etaMinutes: 11, fullSince: null },
  "TrashCan-02": { deviceId: "TrashCan-02", location: binLocations["TrashCan-02"].name, zone: "Zona B", routeOrder: 2, distance: 35, fillPercentage: 72, status: "Hampir Penuh", lastUpdated: "-", prevPct: 68, prevTs: Date.now() - 6000, ratePerMin: 6.0, etaMinutes: 2, fullSince: null },
  "TrashCan-03": { deviceId: "TrashCan-03", location: binLocations["TrashCan-03"].name, zone: "Zona C", routeOrder: 3, distance: 14, fillPercentage: 92, status: "Penuh", lastUpdated: "-", prevPct: 86, prevTs: Date.now() - 6000, ratePerMin: 7.5, etaMinutes: 0, fullSince: Date.now() - 252000 },
  "TrashCan-04": { deviceId: "TrashCan-04", location: binLocations["TrashCan-04"].name, zone: "Zona D", routeOrder: 4, distance: 85, fillPercentage: 17, status: "Aman", lastUpdated: "-", prevPct: 14, prevTs: Date.now() - 6000, ratePerMin: 3.5, etaMinutes: 18, fullSince: null },
  "TrashCan-05": { deviceId: "TrashCan-05", location: binLocations["TrashCan-05"].name, zone: "Zona E", routeOrder: 5, distance: 48, fillPercentage: 64, status: "Hampir Penuh", lastUpdated: "-", prevPct: 59, prevTs: Date.now() - 6000, ratePerMin: 5.2, etaMinutes: 3, fullSince: null },
};

// Riwayat Audit SLA Outsourcing
const slaStats = {
  completedPickups: 14,
  violations: 0,
  totalResponseSeconds: 4620,
  recentLogs: [
    { deviceId: "TrashCan-02", zone: "Zona B - Food Court", responseSec: 255, status: "SLA Terpenuhi", time: "23:18:10" },
    { deviceId: "TrashCan-05", zone: "Zona E - Auditorium", responseSec: 340, status: "SLA Terpenuhi", time: "22:54:02" },
  ],
};

const mqttClient = mqtt.connect("mqtt://broker.hivemq.com");
mqttClient.on("connect", () => {
  mqttClient.subscribe("smarttrashcan/data");
});

mqttClient.on("message", (topic, message) => {
  try {
    const parsed = JSON.parse(message.toString());
    const d = parsed.data ? parsed.data : parsed;
    const id = d.deviceId || d.trashCanId || d.id || "TrashCan-01";
    const pct = Number(d.fillPercentage ?? d.kapasitas ?? d.capacity ?? d.persentase ?? 0);
    const dist = Number(d.distance ?? d.jarak ?? 0);
    const now = Date.now();
    const prev = liveBins[id];

    let ratePerMin = prev ? prev.ratePerMin : 5.0;
    if (prev && pct > prev.fillPercentage) {
      const dtMin = Math.max((now - prev.prevTs) / 60000, 0.08);
      const instantRate = (pct - prev.fillPercentage) / dtMin;
      ratePerMin = Number(((ratePerMin * 0.6) + (instantRate * 0.4)).toFixed(1));
    }

    const remaining = Math.max(0, 80 - pct);
    const etaMinutes = pct >= 80 ? 0 : Math.max(1, Math.round(remaining / Math.max(ratePerMin, 1.5)));
    const st = pct >= 80 ? "Penuh" : pct >= 60 ? "Hampir Penuh" : "Aman";

    let fullSince = prev ? prev.fullSince : null;
    if (pct >= 80 && !fullSince) fullSince = now;
    if (pct < 60) fullSince = null;

    const meta = binLocations[id] || { name: "Area Umum", zone: "Zona A", order: 9 };
    liveBins[id] = {
      deviceId: id,
      location: meta.name,
      zone: meta.zone,
      routeOrder: meta.order,
      distance: dist,
      fillPercentage: pct,
      status: st,
      lastUpdated: d.timestamp || d.waktu || new Date().toISOString(),
      prevPct: pct,
      prevTs: now,
      ratePerMin,
      etaMinutes,
      fullSince,
    };
  } catch (err) {
    console.error("MQTT Dashboard Error:", err.message);
  }
});

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, { "Content-Type": "application/json" });
  res.end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/") {
    const htmlPath = path.join(__dirname, "public", "index.html");
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    return fs.createReadStream(htmlPath).pipe(res);
  }

  if (req.method === "GET" && req.url === "/api/live-status") {
    const bins = Object.values(liveBins);
    const priorityBins = bins
      .filter((b) => b.fillPercentage >= 60)
      .sort((a, b) => (b.fillPercentage - a.fillPercentage) || (a.routeOrder - b.routeOrder));

    const avgSec = slaStats.completedPickups > 0
      ? Math.round(slaStats.totalResponseSeconds / slaStats.completedPickups)
      : 0;

    return sendJson(res, 200, {
      bins,
      route: priorityBins.map((b) => ({
        deviceId: b.deviceId,
        zone: b.zone,
        location: b.location,
        fillPercentage: b.fillPercentage,
      })),
      sla: {
        completedPickups: slaStats.completedPickups,
        violations: slaStats.violations,
        avgResponseSeconds: avgSec,
        recentLogs: slaStats.recentLogs,
      },
    });
  }

  if (req.method === "POST" && req.url === "/api/empty") {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      try {
        const { deviceId } = JSON.parse(body);
        const bin = liveBins[deviceId];
        if (!bin) return sendJson(res, 404, { error: "Device tidak ditemukan" });

        const now = Date.now();
        const responseSec = bin.fullSince
          ? Math.max(45, Math.round((now - bin.fullSince) / 1000))
          : 185;
        const isViolation = responseSec > 1800;

        slaStats.completedPickups += 1;
        if (isViolation) slaStats.violations += 1;
        slaStats.totalResponseSeconds += responseSec;
        slaStats.recentLogs.unshift({
          deviceId: bin.deviceId,
          zone: `${bin.zone} - ${bin.location}`,
          responseSec,
          status: isViolation ? "Melewati SLA (>30m)" : "SLA Terpenuhi",
          time: new Date().toLocaleTimeString("id-ID"),
        });
        if (slaStats.recentLogs.length > 5) slaStats.recentLogs.pop();

        bin.fillPercentage = 5;
        bin.distance = 92;
        bin.status = "Aman";
        bin.fullSince = null;
        bin.etaMinutes = 22;
        bin.lastUpdated = new Date().toISOString();

        return sendJson(res, 200, {
          message: `${deviceId} berhasil ditandai sudah diangkut`,
          responseSec,
        });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    });
    return;
  }

  if (req.method === "GET" && req.url === "/api/records") {
    try {
      const { contract, provider } = await getEnergyContract();
      const network = await provider.getNetwork();
      const blockNumber = await provider.getBlockNumber();
      const count = Number(await contract.getCount());
      const records = [];
      for (let i = 0; i < count; i++) {
        const rec = await contract.getRecord(i);
        records.push({
          index: i,
          deviceId: rec.deviceId || rec[0],
          dataHash: rec.dataHash || rec[1],
          timestamp: Number(rec.timestamp || rec[2]),
        });
      }
      return sendJson(res, 200, {
        chainId: Number(network.chainId),
        blockNumber,
        contractAddress: await contract.getAddress(),
        totalRecords: count,
        records,
      });
    } catch (err) {
      return sendJson(res, 500, { error: err.message });
    }
  }

  if (req.method === "POST" && req.url === "/api/verify") {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      try {
        const { payload, expectedHash } = JSON.parse(body);
        const computedHash = crypto.createHash("sha256").update(payload).digest("hex");
        const cleanExpected = expectedHash.replace(/^0x/, "").toLowerCase();
        const isMatch = computedHash.toLowerCase() === cleanExpected;
        return sendJson(res, 200, { isMatch, computedHash });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    });
    return;
  }

  res.writeHead(404);
  res.end("Not Found");
});

server.listen(PORT, () => {
  console.log(`Web Dashboard Take n Clean berjalan di http://localhost:${PORT}`);
});
