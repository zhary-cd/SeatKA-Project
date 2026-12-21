import type { CarLayout } from '../types';

export const VERIFIED_MAX_AGE_DAYS = 30;

export type EffectiveCarCensusState = 'unmapped' | 'verified' | 'estimated' | 'expired';

export interface ResolvedCarCensusStatus {
  state: EffectiveCarCensusState;
  verifiedAt: string | null;
  ageDays: number | null;
  isExpired: boolean;
}

const SHORT_MONTHS_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

export function getTodayIsoDate(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function normalizeIsoDate(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }
  return trimmed;
}

export function formatShortIndoDate(iso: string | null | undefined): string {
  const clean = normalizeIsoDate(iso);
  if (!clean) return '';
  const [y, m, d] = clean.split('-').map(Number);
  return `${d} ${SHORT_MONTHS_ID[m - 1] || ''} ${y}`.trim();
}

export function getDaysSinceIsoDate(iso: string, now = new Date()): number | null {
  const clean = normalizeIsoDate(iso);
  if (!clean) return null;
  const [y, m, d] = clean.split('-').map(Number);
  const targetUtc = Date.UTC(y, m - 1, d);
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.max(0, Math.floor((todayUtc - targetUtc) / 86_400_000));
}

export function resolveCarCensusStatus(
  car: Pick<CarLayout, 'unmapped' | 'status' | 'verifiedAt'>,
  now = new Date()
): ResolvedCarCensusStatus {
  if (car.unmapped) {
    return {
      state: 'unmapped',
      verifiedAt: null,
      ageDays: null,
      isExpired: false,
    };
  }

  const cleanVerifiedAt = normalizeIsoDate(car.verifiedAt);

  if (car.status === 'estimated') {
    return {
      state: 'estimated',
      verifiedAt: cleanVerifiedAt,
      ageDays: null,
      isExpired: false,
    };
  }

  if (cleanVerifiedAt) {
    const ageDays = getDaysSinceIsoDate(cleanVerifiedAt, now);
    if (ageDays !== null && ageDays > VERIFIED_MAX_AGE_DAYS) {
      return {
        state: 'expired',
        verifiedAt: cleanVerifiedAt,
        ageDays,
        isExpired: true,
      };
    }
    return {
      state: 'verified',
      verifiedAt: cleanVerifiedAt,
      ageDays,
      isExpired: false,
    };
  }

  return {
    state: 'verified',
    verifiedAt: null,
    ageDays: null,
    isExpired: false,
  };
}
