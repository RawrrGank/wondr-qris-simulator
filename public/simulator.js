import { parseDynamicQris, parseStaticQris } from './qris.js';

// ── Helpers ────────────────────────────────────────────────────
const $ = (id) => document.getElementById(id);

// ── State ──────────────────────────────────────────────────────
let scanner = null;
let scanning = false;
let processingScan = false;
let currentQtype = 'dynamic'; // 'dynamic' | 'static'
let payloadData = { type: 'dynamic', partnerReferenceNo: '', nmid: '', amount: '' };
let selectedScenario = 'success';

// ── Status bar clock ───────────────────────────────────────────
function updateClocks() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const t = `${hh}:${mm}`;
  ['sb-time-home', 'sb-time-qris', 'sb-time-confirm', 'sb-time-result'].forEach(id => {
    const el = $(id);
    if (el) el.textContent = t;
  });
}
updateClocks();
setInterval(updateClocks, 30000);

// ── Screen transitions ─────────────────────────────────────────
const SCREENS = ['screen-home', 'screen-qris', 'screen-confirm', 'screen-result'];
let currentScreen = 'screen-home';

function showScreen(toId, direction = 'forward') {
  const from = $(currentScreen);
  const to   = $(toId);
  if (!to || toId === currentScreen) return;

  if (direction === 'forward') {
    from.dataset.state = 'left';
    to.dataset.state   = 'active';
  } else {
    from.dataset.state = 'right';
    to.dataset.state   = 'active';
  }
  currentScreen = toId;
}

// ── Home screen ────────────────────────────────────────────────
$('btn-qris-tile').addEventListener('click', () => {
  navigateToQris();
});

$('btn-login').addEventListener('click', () => {
  navigateToQris();
});

function navigateToQris() {
  showScreen('screen-qris', 'forward');
  startCameraScanner();
}

// ── Back buttons ───────────────────────────────────────────────
$('btn-qris-back').addEventListener('click', () => {
  stopScanner();
  showScreen('screen-home', 'back');
});

$('btn-confirm-back').addEventListener('click', () => {
  showScreen('screen-qris', 'back');
  if (!scanning) startCameraScanner();
});

$('btn-result-back').addEventListener('click', () => {
  showScreen('screen-home', 'back');
});

$('btn-again').addEventListener('click', () => {
  showScreen('screen-home', 'back');
});

// ── QRIS type toggle ───────────────────────────────────────────
function setQtype(qtype) {
  currentQtype = qtype;
  $('qtype-dyn').classList.toggle('active', qtype === 'dynamic');
  $('qtype-sta').classList.toggle('active', qtype === 'static');
  $('field-ref').style.display  = qtype === 'dynamic' ? 'block' : 'none';
  $('field-nmid').style.display = qtype === 'static'  ? 'block' : 'none';
}

$('qtype-dyn').addEventListener('click', () => setQtype('dynamic'));
$('qtype-sta').addEventListener('click', () => setQtype('static'));
setQtype('dynamic');

// ── Camera scanner ─────────────────────────────────────────────
async function stopScanner() {
  if (!scanner || !scanning) return;
  try {
    await scanner.stop();
    await scanner.clear();
  } catch (_) {}
  scanning = false;
}

async function startCameraScanner() {
  if (!window.Html5Qrcode) {
    showManualEntry('Pemindai kamera tidak tersedia.');
    return;
  }

  const statusEl = $('qris-scan-status');
  statusEl.textContent = '';
  statusEl.className = 'qris-manual-status';

  try {
    scanner = new window.Html5Qrcode('qr-reader');
    processingScan = false;
    scanning = true;

    await scanner.start(
      { facingMode: 'environment' },
      { fps: 10, qrbox: { width: 200, height: 200 } },
      async (decodedText) => {
        if (processingScan) return;
        processingScan = true;
        try {
          handleScannedQris(decodedText);
        } catch (err) {
          statusEl.textContent = err.message;
          statusEl.className = 'qris-manual-status error';
          processingScan = false;
        }
      },
    );
  } catch (err) {
    scanning = false;
    showManualEntry(`Kamera tidak dapat dimulai. Masukkan detail secara manual.`);
  }
}

function handleScannedQris(raw) {
  try {
    const { partnerReferenceNo, amount } = parseDynamicQris(raw);
    payloadData = { type: 'dynamic', partnerReferenceNo, nmid: '', amount: String(amount) };
    stopScanner().then(() => navigateToConfirm());
    return;
  } catch (_) {}

  try {
    const { nmid } = parseStaticQris(raw);
    payloadData = { type: 'static', partnerReferenceNo: '', nmid, amount: '' };
    stopScanner().then(() => navigateToConfirm());
    return;
  } catch (_) {}

  throw new Error('QR tidak dikenali sebagai QRIS yang valid.');
}

function showManualEntry(message) {
  const manual = $('qris-manual');
  manual.classList.add('visible');
  if (message) {
    const st = $('qris-scan-status');
    st.textContent = message;
    st.className = 'qris-manual-status';
  }
}

// ── Gallery (file upload) fallback ─────────────────────────────
$('btn-gallery').addEventListener('click', () => {
  $('gallery-input').click();
});

$('gallery-input').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  if (!window.Html5Qrcode) { showManualEntry('Pemindai tidak tersedia.'); return; }

  const statusEl = $('qris-scan-status');
  showManualEntry('Memproses gambar...');
  statusEl.textContent = 'Memproses gambar...';

  try {
    const result = await Html5Qrcode.scanFile(file, true);
    handleScannedQris(result);
  } catch (err) {
    statusEl.textContent = 'Gagal membaca QR dari gambar. Coba gambar lain.';
    statusEl.className = 'qris-manual-status error';
  }
  e.target.value = '';
});

// ── Flash button (not available on web) ───────────────────────
$('btn-flash').addEventListener('click', () => {
  const st = $('qris-scan-status');
  showManualEntry('');
  st.textContent = 'Flash tidak tersedia di browser.';
  st.className = 'qris-manual-status';
});

// ── Tabs ───────────────────────────────────────────────────────
$('tab-kode-qr').addEventListener('click', () => {
  $('tab-kode-qr').classList.add('active');
  $('tab-qris-tap').classList.remove('active');
  if (!scanning) startCameraScanner();
});

$('tab-qris-tap').addEventListener('click', () => {
  const st = $('qris-scan-status');
  showManualEntry('');
  st.textContent = 'QRIS Tap belum tersedia di simulator ini.';
  st.className = 'qris-manual-status';
});

// ── Manual proceed button ──────────────────────────────────────
$('btn-manual-proceed').addEventListener('click', () => {
  const statusEl = $('qris-scan-status');
  statusEl.textContent = '';
  statusEl.className = 'qris-manual-status';

  if (currentQtype === 'dynamic') {
    const ref = $('manual-ref').value.trim();
    if (!ref) {
      statusEl.textContent = 'Nomor tagihan wajib diisi.';
      statusEl.className = 'qris-manual-status error';
      return;
    }
    if (ref.length > 25) {
      statusEl.textContent = 'Nomor tagihan maksimal 25 karakter.';
      statusEl.className = 'qris-manual-status error';
      return;
    }
    payloadData = { type: 'dynamic', partnerReferenceNo: ref, nmid: '', amount: '' };
  } else {
    const nmid = $('manual-nmid').value.trim();
    if (!nmid) {
      statusEl.textContent = 'NMID merchant wajib diisi.';
      statusEl.className = 'qris-manual-status error';
      return;
    }
    payloadData = { type: 'static', partnerReferenceNo: '', nmid, amount: '' };
  }

  stopScanner().then(() => navigateToConfirm());
});

// ── Navigate to confirm ────────────────────────────────────────
function navigateToConfirm() {
  const isDynamic = payloadData.type === 'dynamic';
  const refDisplay = isDynamic ? payloadData.partnerReferenceNo : payloadData.nmid;

  $('conf-merchant-name').textContent = isDynamic ? 'QRIS Dinamis' : 'QRIS Statis';
  $('conf-merchant-ref').textContent  = refDisplay || '—';

  if (payloadData.amount) {
    $('conf-amount').value = payloadData.amount;
  } else {
    $('conf-amount').value = '';
  }

  showScreen('screen-confirm', 'forward');
}

// ── Scenario chips ─────────────────────────────────────────────
document.querySelectorAll('.scenario-chip').forEach(chip => {
  chip.addEventListener('click', () => {
    document.querySelectorAll('.scenario-chip').forEach(c => c.classList.remove('selected'));
    chip.classList.add('selected');
    selectedScenario = chip.dataset.scenario;
  });
});

// ── Pay button ─────────────────────────────────────────────────
$('btn-pay').addEventListener('click', async () => {
  const btn    = $('btn-pay');
  const amount = Number($('conf-amount').value);

  if (!amount || amount < 1) {
    $('conf-amount').focus();
    return;
  }

  const body = {
    type:     payloadData.type,
    amount,
    scenario: selectedScenario,
    partnerReferenceNo: payloadData.partnerReferenceNo || undefined,
    nmid:               payloadData.nmid               || undefined,
  };

  btn.disabled = true;
  btn.textContent = 'Mengirim...';

  let responseData = null;
  let isSuccess = false;

  try {
    const response = await fetch('/simulate/pay', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'ngrok-skip-browser-warning': '1' },
      body: JSON.stringify(body),
    });
    responseData = await response.json();
    isSuccess = response.ok && !responseData.error;
  } catch (err) {
    responseData = { error: err.message };
    isSuccess = false;
  } finally {
    btn.disabled = false;
    btn.textContent = 'Bayar Sekarang';
  }

  navigateToResult(body, responseData, isSuccess);
});

// ── Navigate to result ─────────────────────────────────────────
const SCENARIO_LABELS = {
  success:  'Sukses',
  mismatch: 'Nominal Berbeda',
  failed:   'Gagal',
  double:   'Pembayaran Ganda',
  late:     'Callback Terlambat',
};

function formatRupiah(n) {
  return 'Rp ' + Number(n).toLocaleString('id-ID');
}

function navigateToResult(body, responseData, isSuccess) {
  const icon = $('result-icon');
  const title = $('result-title');
  const sub   = $('result-sub');

  if (isSuccess) {
    icon.textContent = '✅';
    icon.className = 'result-icon success';
    title.textContent = 'Notifikasi Terkirim';
    title.className = 'result-status-title success';
    sub.textContent = 'Callback berhasil dikirim ke backend.';
  } else {
    icon.textContent = '❌';
    icon.className = 'result-icon failed';
    title.textContent = 'Gagal Mengirim';
    title.className = 'result-status-title failed';
    const errMsg = responseData?.error || responseData?.message || 'Periksa koneksi atau konfigurasi backend.';
    sub.textContent = errMsg;
  }

  $('res-amount').textContent   = formatRupiah(body.amount);
  $('res-ref').textContent      = body.partnerReferenceNo || body.nmid || '—';
  $('res-type').textContent     = body.type === 'dynamic' ? 'Dinamis' : 'Statis';
  $('res-scenario').textContent = SCENARIO_LABELS[body.scenario] || body.scenario;
  $('res-sent').textContent     = responseData?.sent != null ? `${responseData.sent} notifikasi` : '—';

  const jsonEl = $('result-json');
  jsonEl.textContent = JSON.stringify(responseData, null, 2);
  jsonEl.classList.remove('visible');
  $('btn-json-toggle').setAttribute('aria-expanded', 'false');

  showScreen('screen-result', 'forward');
}

// ── JSON toggle ────────────────────────────────────────────────
$('btn-json-toggle').addEventListener('click', () => {
  const expanded = $('btn-json-toggle').getAttribute('aria-expanded') === 'true';
  $('btn-json-toggle').setAttribute('aria-expanded', String(!expanded));
  $('result-json').classList.toggle('visible', !expanded);
});
