const mqtt = require('mqtt');
const crypto = require('crypto'); // Modul bawaan Node.js untuk hashing

const client = mqtt.connect('mqtt://broker.hivemq.com');
const TOPIC_TRASHCAN = 'smarttrashcan/data';
const MAX_HEIGHT_CM = 100;

// Fungsi untuk membuat Hash SHA-256 dari string data
function generateHash(dataString) {
    return crypto.createHash('sha256').update(dataString).digest('hex');
}

client.on('connect', () => {
    console.log('Sensor Smart Trash Can terhubung ke MQTT Broker.');

    setInterval(() => {
        const distanceCm = Math.floor(Math.random() * (MAX_HEIGHT_CM - 5)) + 5;
        let fillPercentage = Math.round(((MAX_HEIGHT_CM - distanceCm) / MAX_HEIGHT_CM) * 100);
        if (fillPercentage < 0) fillPercentage = 0;
        if (fillPercentage > 100) fillPercentage = 100;

        let status = 'Aman';
        if (fillPercentage >= 80) status = 'Hampir Penuh';
        if (fillPercentage >= 95) status = 'Penuh';

        // 1. Buat payload data utama
        const rawData = {
            trashcanId: 'TrashCan-01',
            distanceCm: distanceCm,
            fillPercentage: fillPercentage,
            status: status,
            timestamp: new Date().toISOString()
        };

        // 2. Generate Hash SHA-256 dari isi data
        const dataString = JSON.stringify(rawData);
        const hash = generateHash(dataString);

        // 3. Gabungkan data asli dan hash ke dalam paket pengiriman
        const payload = JSON.stringify({
            data: rawData,
            hash: hash
        });

        client.publish(TOPIC_TRASHCAN, payload, () => {
            console.log(`[SENSOR DATA SENT]:`);
            console.log(`Data: ${dataString}`);
            console.log(`Hash: ${hash}\n`);
        });
    }, 5000);
});

client.on('error', (err) => {
    console.error('Koneksi sensor error:', err);
});