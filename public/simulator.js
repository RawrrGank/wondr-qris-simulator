import { parseDynamicQris } from './qris.js';

const $ = (id) => document.getElementById(id);
let scanner;
let scanning = false;
let processingScan = false;

const sync = () => {
  const dynamic = $('type').value === 'dynamic';
  document.querySelector('.dyn').style.display = dynamic ? 'block' : 'none';
  document.querySelector('.stat').style.display = dynamic ? 'none' : 'block';
};

const stopScanner = async () => {
  if (!scanner || !scanning) return;
  await scanner.stop();
  await scanner.clear();
  scanning = false;
  $('type').disabled = false;
  $('scan-start').disabled = false;
  $('scan-start').hidden = false;
  $('scan-stop').hidden = true;
};

$('type').addEventListener('change', sync);
sync();

$('scan-start').addEventListener('click', async () => {
  const status = $('scan-status');
  if (!window.Html5Qrcode) {
    status.textContent = 'Pemindai tidak tersedia. Pastikan dependency terpasang dan halaman dimuat ulang.';
    return;
  }

  scanner ??= new window.Html5Qrcode('qr-reader');
  processingScan = false;
  scanning = true;
  $('type').disabled = true;
  $('scan-start').disabled = true;
  status.textContent = 'Meminta akses kamera...';
  try {
    await scanner.start(
      { facingMode: 'environment' },
      { fps: 10, qrbox: { width: 250, height: 250 } },
      async (decodedText) => {
        if (processingScan) return;
        processingScan = true;
        try {
          const { partnerReferenceNo, amount } = parseDynamicQris(decodedText);
          $('type').value = 'dynamic';
          sync();
          $('partnerReferenceNo').value = partnerReferenceNo;
          $('amount').value = String(amount);
          status.textContent = 'QRIS dinamis terbaca; nomor tagihan dan nominal sudah diisi.';
          await stopScanner();
        } catch (error) {
          status.textContent = error.message;
          processingScan = false;
        }
      },
    );
    if (scanning) {
      $('scan-start').hidden = true;
      $('scan-stop').hidden = false;
      $('scan-start').disabled = false;
      if (!processingScan) status.textContent = 'Arahkan kamera ke QRIS dinamis.';
    }
  } catch (error) {
    scanning = false;
    $('type').disabled = false;
    $('scan-start').disabled = false;
    $('scan-start').hidden = false;
    $('scan-stop').hidden = true;
    status.textContent = `Kamera tidak dapat dimulai: ${error.message}`;
  }
});

$('scan-stop').addEventListener('click', async () => {
  try {
    await stopScanner();
    $('scan-status').textContent = 'Pemindaian dihentikan.';
  } catch (error) {
    $('scan-status').textContent = `Kamera tidak dapat dihentikan: ${error.message}`;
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
