const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { getEnergyContract } = require("./src/contractClient");

const PORT = 3000;

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, { "Content-Type": "application/json" });
  res.end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/") {
    const htmlPath = path.join(__dirname, "public", "index.html");
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(fs.readFileSync(htmlPath, "utf8"));
    return;
  }

  if (req.method === "GET" && req.url === "/api/records") {
    try {
      const { provider, contract } = await getEnergyContract();
      const address = await contract.getAddress();
      const network = await provider.getNetwork();
      const blockNumber = await provider.getBlockNumber();
      const count = Number(await contract.getCount());

      const records = [];
      for (let i = 0; i < count; i++) {
        const item = await contract.getRecord(i);
        records.push({
          index: i,
          deviceId: item[0],
          dataHash: item[1],
          timestamp: Number(item[2]),
        });
      }

      sendJson(res, 200, {
        chainId: Number(network.chainId),
        contractAddress: address,
        blockNumber,
        count,
        records,
      });
    } catch (err) {
      sendJson(res, 500, { error: err.message });
    }
    return;
  }

  if (req.method === "POST" && req.url === "/api/verify") {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", async () => {
      try {
        const { rawPayload, expectedHash } = JSON.parse(body);
        let normalized = rawPayload.trim();
        try {
          normalized = JSON.stringify(JSON.parse(normalized));
        } catch (_) {}

        const computedHash = crypto
          .createHash("sha256")
          .update(normalized)
          .digest("hex");

        const { contract } = await getEnergyContract();
        const count = Number(await contract.getCount());
        let matchedIndex = -1;

        for (let i = 0; i < count; i++) {
          const item = await contract.getRecord(i);
          if (item[1] === computedHash) {
            matchedIndex = i;
            break;
          }
        }

        const isValid = expectedHash
          ? computedHash === expectedHash.trim()
          : matchedIndex !== -1;

        sendJson(res, 200, {
          computedHash,
          isValid,
          matchedIndex,
        });
      } catch (err) {
        sendJson(res, 400, { error: err.message });
      }
    });
    return;
  }

  res.writeHead(404);
  res.end("Not Found");
});

server.listen(PORT, () => {
  console.log(`Dashboard running at http://localhost:${PORT}`);
});