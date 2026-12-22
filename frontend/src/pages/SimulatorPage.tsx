import { useEffect, useState } from 'react';
import { ConfirmScreen, CpmFlow, HomeScreen, PayScreen, PinScreen, ResultScreen, ScanScreen, SplashScreen } from '../components/organisms';
import { PhoneShell } from '../components/templates';
import { submitPayment } from '../services/payment';
import type { PaymentResult, Scenario } from '../types';
import type { Checkout, Screen } from '../types/flow';

// Skenario uji lewat URL, mis. ?skenario=mismatch | failed | double | late (&waktu=2026-12-15T10:00)
const query = new URLSearchParams(location.search);
const scenario = (['mismatch', 'failed', 'double', 'late'].find(s => s === query.get('skenario')) ?? 'success') as Scenario;
const paidTime = query.get('waktu') ?? '';

const initialFunds = [{ name: 'TAPLUS MUDA', no: '*******158', balance: 15000 }, { name: 'TAPLUS PEGAWAI BNI', no: '*******477', balance: 2450000 }];

export function SimulatorPage() {
  const [screen, setScreen] = useState<Screen>('splash');
  const [checkout, setCheckout] = useState<Checkout | null>(null);
  const [funds, setFunds] = useState(initialFunds);
  const [fund, setFund] = useState(0);
  const [result, setResult] = useState<PaymentResult | null>(null);
  const [outcome, setOutcome] = useState({ ok: false, message: '' });
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 2500); return () => clearTimeout(t); }, [toast]);

  const pay = async () => {
    if (!checkout) return;
    const amount = Number(checkout.amount);
    setBusy(true); setResult(null);
    try {
      const res = await submitPayment({ type: checkout.type, amount, scenario, ...(checkout.type === 'dynamic' ? { partnerReferenceNo: checkout.id } : { nmid: checkout.id }), ...(scenario === 'late' && paidTime ? { paidTime: new Date(paidTime).toISOString() } : {}) });
      setResult(res);
      console.info('[pay]', res);
      const rejected = res.results?.find(r => r.httpStatus >= 300);
      const ok = !rejected && scenario !== 'failed';
      setOutcome({ ok, message: rejected ? `Transaksi ditolak (kode ${rejected.httpStatus}). Silakan coba lagi.` : 'Transaksi tidak dapat diproses. Saldo kamu tidak terpotong.' });
      if (ok) setFunds(list => list.map((f, i) => i === fund ? { ...f, balance: f.balance - amount } : f));
    } catch (error) {
      setResult((error as { result?: PaymentResult }).result ?? null);
      setOutcome({ ok: false, message: error instanceof Error ? error.message : 'Gagal mengirim pembayaran.' });
    }
    setBusy(false); setScreen('result');
  };
  const scan = () => setScreen('scan');
  const home = () => setScreen('home');

  const view = () => {
    if (screen === 'splash') return <SplashScreen onDone={home} />;
    if (screen === 'scan') return <ScanScreen onBack={home} onDone={c => { setCheckout(c); setScreen('pay'); }} />;
    if (screen === 'cpm') return <CpmFlow onHome={home} />;
    if (!checkout || screen === 'home') return <HomeScreen onScan={scan} onCpm={() => setScreen('cpm')} onToast={setToast} />;
    if (screen === 'pay') return <PayScreen checkout={checkout} funds={funds} fund={fund} onFund={setFund} onAmount={amount => setCheckout({ ...checkout, amount })} onBack={scan} onNext={() => setScreen('confirm')} />;
    if (screen === 'confirm') return <ConfirmScreen checkout={checkout} fund={funds[fund]} onBack={() => setScreen('pay')} onNext={() => setScreen('pin')} />;
    if (screen === 'pin') return <PinScreen busy={busy} onBack={() => setScreen('confirm')} onComplete={() => void pay()} />;
    return <ResultScreen {...outcome} result={result} checkout={checkout} fund={funds[fund]} onHome={home} onRetry={scan} />;
  };

  return <PhoneShell toast={toast}>{view()}</PhoneShell>;
}
