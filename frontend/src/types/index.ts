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
