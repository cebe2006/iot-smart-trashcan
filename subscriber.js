const mqtt = require('mqtt');
const crypto = require('crypto');

const client = mqtt.connect('mqtt://broker.hivemq.com');
const TOPIC_TRASHCAN = 'smarttrashcan/data';

function generateHash(dataString) {
    return crypto.createHash('sha256').update(dataString).digest('hex');
}

client.on('connect', () => {
    console.log('Subscriber Smart Trash Can terhubung ke MQTT Broker.');
    
    client.subscribe(TOPIC_TRASHCAN, (err) => {
        if (!err) {
            console.log(`Berhasil subscribe ke topik: ${TOPIC_TRASHCAN}\n`);
        }
    });
});

client.on('message', (topic, message) => {
    try {
        const packet = JSON.parse(message.toString());
        const receivedData = packet.data;
        const receivedHash = packet.hash;

        // 1. Hitung ulang hash dari data yang diterima
        const calculatedHash = generateHash(JSON.stringify(receivedData));

        console.log(`--- UPDATE DARI ${receivedData.trashcanId} ---`);
        
        // 2. Verifikasi Integritas Data (Hashing Check)
        if (calculatedHash === receivedHash) {
            console.log('STATUS HASH : ✅ VALID (Data Aman & Tidak Berubah)');
        } else {
            console.log('STATUS HASH : ❌ INVALID (Data Telah Dimanipulasi!)');
        }

        console.log(`Hash SHA-256 : ${receivedHash}`);
        console.log(`Jarak        : ${receivedData.distanceCm} cm`);
        console.log(`Kapasitas    : ${receivedData.fillPercentage}%`);
        console.log(`Status       : ${receivedData.status}`);
        console.log(`Waktu        : ${receivedData.timestamp}`);

        if (receivedData.fillPercentage >= 80) {
            console.log(`⚠️ WARNING: Tempat sampah ${receivedData.trashcanId} ${receivedData.status}!`);
        }
        console.log('------------------------------------\n');

    } catch (error) {
        console.error('Format data tidak valid:', message.toString());
    }
});

client.on('error', (err) => {
    console.error('Koneksi subscriber error:', err);
});