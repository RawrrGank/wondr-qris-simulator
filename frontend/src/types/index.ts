export type QrisType = 'dynamic' | 'static';
export type Scenario = 'success' | 'mismatch' | 'failed' | 'double' | 'late';

export interface PaymentPayload {
  type: QrisType;
  amount: number;
  scenario: Scenario;
  partnerReferenceNo?: string;
  nmid?: string;
  paidTime?: string;
}

export interface PaymentResult {
  scenario?: string;
  type?: string;
  sent?: number;
  results?: Array<{
    httpStatus: number;
    externalId: string;
    referenceNo?: string;
    response: unknown;
  }>;
  error?: string;
  [key: string]: unknown;
}

export interface QrisData {
  partnerReferenceNo: string;
  amount: number;
}

// --- CPM (QR-16): pelanggan menampilkan QR, kasir memindai ---
export type CpmScenario = 'success' | 'pending' | 'failed';

export interface CpmPayload {
  qrContent: string;
  amount: number;
  scenario: CpmScenario;
}

/** Respons /simulate/cpm: meneruskan jawaban backend POST /api/v1/qris/cpm. */
export interface CpmResult {
  scenario?: string;
  backend?: {
    data?: { id?: string; status?: string; amount?: number; referenceNo?: string | null; qrMode?: string; [k: string]: unknown };
    error?: { code?: string; message?: string } | unknown;
  };
  error?: string;
}
