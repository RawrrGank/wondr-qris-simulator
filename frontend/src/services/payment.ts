import type { CpmPayload, CpmResult, PaymentPayload, PaymentResult } from '../types';

export async function submitPayment(payload: PaymentPayload): Promise<PaymentResult> {
  const response = await fetch('/simulate/pay', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'ngrok-skip-browser-warning': '1' },
    body: JSON.stringify(payload),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(result.error || `Permintaan gagal (${response.status})`), { result });
  return result as PaymentResult;
}

/** CPM (QR-16): kasir memproses QR pelanggan → POST /simulate/cpm (yang memanggil /api/v1/qris/cpm backend). */
export async function cpmPay(payload: CpmPayload): Promise<CpmResult> {
  const response = await fetch('/simulate/cpm', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'ngrok-skip-browser-warning': '1' },
    body: JSON.stringify(payload),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(result.error || `Permintaan gagal (${response.status})`), { result });
  return result as CpmResult;
}

export async function checkHealth() {
  const response = await fetch('/healthz');
  if (!response.ok) throw new Error('Simulator tidak dapat dijangkau');
  return response.json();
}
