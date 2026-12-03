# Smart TrashCan IoT - Local Blockchain Data Integrity

Simulasi integrasi perangkat IoT tempat sampah pintar (`TrashCan-01`) dengan jaringan blockchain lokal berbasis Hardhat. Proyek ini menerapkan pencatatan *hash* SHA-256 secara *on-chain* untuk memastikan data telemetri sensor tidak dimanipulasi setelah dikirim melalui protokol MQTT.

## Latar Belakang & Studi Kasus

Pengiriman data langsung ke jaringan *public blockchain* membutuhkan biaya *gas*, konfigurasi dompet eksternal, serta berisiko mengalami keterlambatan jaringan saat pengujian. Simulasi lokal memakai Hardhat memungkinkan pengujian alur *end-to-end* dari sensor hingga penyimpanan kontrak secara cepat dan terkontrol.

Studi kasus yang digunakan adalah pemantauan kapasitas tempat sampah (`TrashCan-01`) dengan parameter:
- `distanceCm`: jarak permukaan sampah ke sensor ultrasonik (cm)
- `fillPercentage`: persentase kapasitas terisi (`0% - 100%`)
- `status`: kategori kapasitas (`Aman` < 80%, `Hampir Penuh` >= 80%, `Penuh` >= 95%)

## Arsitektur Sistem

    +-------------------+      MQTT (JSON + Hash)      +------------------------+
    |    sensor.js      | ---------------------------> |  broker.hivemq.com     |
    |  (TrashCan-01)    |   topic: smarttrashcan/data  |   (Public MQTT Broker) |
    +-------------------+                              +------------------------+
                                                                   |
                                                                   v
    +-------------------+       JSON-RPC / Ethers      +------------------------+
    |  Hardhat Network  | <--------------------------- |     processor.js       |
    |  EnergyData.sol   |     storeData(id, hash)      |  (SHA-256 & Tx Queue)  |
    +-------------------+                              +------------------------+
             |
             v
    +-------------------+
    |   dashboard.js    | ---> Web UI (http://localhost:3000)
    |  (Hash Verifier)  |      Cek ledger & simulasi tampering
    +-------------------+

Alur kerja sistem menggunakan pola **Off-Chain Raw Data + On-Chain Hash**:
1. `sensor.js` membaca simulasi jarak sampah setiap 5 detik, membentuk payload JSON, menghitung *hash* SHA-256, lalu mempublikasikannya ke topik `smarttrashcan/data`.
2. `processor.js` menerima pesan dari broker MQTT, memverifikasi ulang *hash* SHA-256 dari data mentah, lalu mengirim `deviceId` dan `dataHash` ke fungsi `storeData()` pada smart contract `EnergyData.sol`.
3. `dashboard.js` membaca daftar rekaman dari blockchain melalui `ethers.js` (`getCount()` dan `getRecord()`) dan menyediakan fitur pengecekan keaslian data.

## Struktur Folder

    ├── config/
    │   └── contractInfo.json      # Alamat kontrak aktif & konfigurasi RPC lokal
    ├── contracts/
    │   └── EnergyData.sol         # Smart contract penyimpanan record & hash
    ├── public/
    │   └── index.html             # Tampilan web dashboard verifikasi
    ├── scripts/
    │   ├── deploy.js              # Skrip deploy kontrak ke jaringan Hardhat
    │   └── testStore.js           # Skrip uji penyimpanan & pembacaan record awal
    ├── src/
    │   └── contractClient.js      # Inisialisasi provider, signer, dan instance kontrak
    ├── tools/
    │   ├── checkCode.js           # Pengecekan bytecode kontrak pada jaringan aktif
    │   ├── printStoreSig.js       # Pengecekan signature fungsi storeData()
    │   ├── testTamper.js          # Simulasi pengujian manipulasi data (tampering)
    │   └── verifyCountAndLast.js  # Verifikasi chainId, jumlah blok, dan record terakhir
    ├── dashboard.js               # Server HTTP lokal untuk web dashboard
    ├── hardhat.config.js          # Konfigurasi Hardhat
    ├── package.json               # Daftar dependensi proyek
    ├── processor.js               # Bridge MQTT ke smart contract
    ├── sensor.js                  # Simulasi publisher sensor IoT
    └── subscriber.js              # Subscriber pemantau pesan MQTT

## Cara Menjalankan Proyek

### 1. Instalasi Dependensi & Kompilasi Kontrak
    npm install
    npx hardhat compile

### 2. Menjalankan Jaringan Lokal & Deploy Kontrak
Buka terminal pertama untuk menjalankan node Ethereum lokal (`chainId: 31337`):

    npx hardhat node

Buka terminal kedua untuk melakukan deploy kontrak ke jaringan lokal:

    npx hardhat run scripts/deploy.js --network localhost

Alamat kontrak hasil deploy akan otomatis tersimpan ke `config/contractInfo.json` (contoh: `0x5FbDB2315678afecb367f032d93F642f64180aa3`).

### 3. Menjalankan Alur IoT ke Blockchain
Pada terminal kedua, jalankan *backend processor*:

    node processor.js

Buka terminal ketiga untuk menjalankan simulasi sensor:

    node sensor.js

### 4. Verifikasi & Web Dashboard
Hentikan `sensor.js` (`Ctrl + C`), lalu jalankan skrip verifikasi atau buka dashboard:

    node tools/verifyCountAndLast.js
    node tools/testTamper.js
    node dashboard.js

Akses dashboard melalui browser di `http://localhost:3000`.

## Hasil Pengujian Integritas Data

Pengujian dilakukan dengan membandingkan *hash* SHA-256 dari data sensor asli terhadap catatan yang sudah tersimpan di blockchain:

| Skenario Uji | Payload Data (`TrashCan-01`) | SHA-256 Hash | Status Validasi |
| :--- | :--- | :--- | :--- |
| **Data Asli (Normal)** | `distanceCm: 8, fillPercentage: 92, status: "Hampir Penuh"` | `143014176043fd88...e3790f015f273` | **VALID** (Cocok dengan ledger) |
| **Simulasi Modifikasi (Tampered)** | `distanceCm: 8, fillPercentage: 15, status: "Aman"` | `9f84c201a7b319d4...41e80c92b104a` | **INVALID / TAMPERED** (Hash berubah total) |

Perubahan satu nilai atribut pada payload JSON menghasilkan *hash* yang berbeda seluruhnya sehingga manipulasi data dapat langsung terdeteksi.