import { parseDynamicQris, parseStaticQris } from './qris.js';

const $ = (id) => document.getElementById(id);
let scanner;
let scanning = false;
let processingScan = false;

const sync = () => {
  const dynamic = $('type').value === 'dynamic';
  document.querySelector('.dyn').style.display = dynamic ? 'block' : 'none';
  document.querySelector('.stat').style.display = dynamic ? 'none' : 'block';
};

const stopScanner = async (startId, stopId) => {
  if (!scanner || !scanning) return;
  await scanner.stop();
  await scanner.clear();
  scanning = false;
  $('type').disabled = false;
  $(startId).disabled = false;
  $(startId).hidden = false;
  $(stopId).hidden = true;
};

const startScanner = async (readerId, startId, stopId, statusId, onSuccess) => {
  const status = $(statusId);
  if (!window.Html5Qrcode) {
    status.textContent = 'Pemindai tidak tersedia. Pastikan dependency terpasang dan halaman dimuat ulang.';
    return;
  }
  scanner = new window.Html5Qrcode(readerId);
  processingScan = false;
  scanning = true;
  $('type').disabled = true;
  $(startId).disabled = true;
  status.textContent = 'Meminta akses kamera...';
  try {
    await scanner.start(
      { facingMode: 'environment' },
      { fps: 10, qrbox: { width: 250, height: 250 } },
      async (decodedText) => {
        if (processingScan) return;
        processingScan = true;
        try {
          await onSuccess(decodedText);
          await stopScanner(startId, stopId);
        } catch (error) {
          status.textContent = error.message;
          processingScan = false;
        }
      },
    );
    if (scanning) {
      $(startId).hidden = true;
      $(stopId).hidden = false;
      $(startId).disabled = false;
      if (!processingScan) status.textContent = `Arahkan kamera ke QRIS.`;
    }
  } catch (error) {
    scanning = false;
    $('type').disabled = false;
    $(startId).disabled = false;
    $(startId).hidden = false;
    $(stopId).hidden = true;
    status.textContent = `Kamera tidak dapat dimulai: ${error.message}`;
  }
};

$('type').addEventListener('change', sync);
sync();

$('scan-start').addEventListener('click', () =>
  startScanner('qr-reader', 'scan-start', 'scan-stop', 'scan-status', async (decodedText) => {
    const { partnerReferenceNo, amount } = parseDynamicQris(decodedText);
    $('partnerReferenceNo').value = partnerReferenceNo;
    $('amount').value = String(amount);
    $('scan-status').textContent = 'QRIS dinamis terbaca; nomor tagihan dan nominal sudah diisi.';
  }),
);

$('scan-stop').addEventListener('click', async () => {
  try {
    await stopScanner('scan-start', 'scan-stop');
    $('scan-status').textContent = 'Pemindaian dihentikan.';
  } catch (error) {
    $('scan-status').textContent = `Kamera tidak dapat dihentikan: ${error.message}`;
  }
});

$('scan-start-static').addEventListener('click', () =>
  startScanner('qr-reader-static', 'scan-start-static', 'scan-stop-static', 'scan-status-static', async (decodedText) => {
    const { nmid } = parseStaticQris(decodedText);
    $('nmid').value = nmid;
    $('scan-status-static').textContent = 'QRIS statis terbaca; NMID sudah diisi.';
  }),
);

$('scan-stop-static').addEventListener('click', async () => {
  try {
    await stopScanner('scan-start-static', 'scan-stop-static');
    $('scan-status-static').textContent = 'Pemindaian dihentikan.';
  } catch (error) {
    $('scan-status-static').textContent = `Kamera tidak dapat dihentikan: ${error.message}`;
  }
});

$('pay').addEventListener('click', async () => {
  const button = $('pay');
  const output = $('out');
  const body = {
    type: $('type').value,
    amount: Number($('amount').value),
    scenario: $('scenario').value,
    partnerReferenceNo: $('partnerReferenceNo').value.trim() || undefined,
    nmid: $('nmid').value.trim() || undefined,
  };
  button.disabled = true;
  output.hidden = false;
  output.textContent = 'Mengirim...';
  try {
    const response = await fetch('/simulate/pay', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'ngrok-skip-browser-warning': '1' },
      body: JSON.stringify(body),
    });
    output.textContent = JSON.stringify(await response.json(), null, 2);
  } catch (error) {
    output.textContent = `Error: ${error.message}`;
  } finally {
    button.disabled = false;
  }
});
