import type { QrisType } from '.';
export type Screen = 'splash' | 'home' | 'scan' | 'pay' | 'confirm' | 'pin' | 'result' | 'cpm';
export interface Checkout { type: QrisType; id: string; amount: string; locked: boolean; name: string; city: string }
export interface Fund { name: string; no: string; balance: number }
