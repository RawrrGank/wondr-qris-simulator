import type { CpmNotification, PaymentPayload, PaymentResult } from '../types';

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

/**
 * CPM (QR-16) kanal issuer→consumer: app pembeli mem-poll hasil untuk token QR yang ia tampilkan.
 * Hasil diisi acquirer/issuer saat FE merchant memanggil backend; simulator ini TIDAK memicu pembayaran.
 */
export async function cpmNotification(token: string): Promise<CpmNotification> {
  const response = await fetch(`/simulate/cpm/notification?token=${encodeURIComponent(token)}`, {
    headers: { 'ngrok-skip-browser-warning': '1' },
  });
  if (!response.ok) return { status: 'NONE' };
  return (await response.json().catch(() => ({ status: 'NONE' }))) as CpmNotification;
}

export async function checkHealth() {
  const response = await fetch('/healthz');
  if (!response.ok) throw new Error('Simulator tidak dapat dijangkau');
  return response.json();
}
