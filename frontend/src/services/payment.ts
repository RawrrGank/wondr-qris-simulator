import type { PaymentPayload, PaymentResult } from '../types';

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

export async function checkHealth() {
  const response = await fetch('/healthz');
  if (!response.ok) throw new Error('Simulator tidak dapat dijangkau');
  return response.json();
}
