export interface BinanceTrialLockRecord {
  keyHash: string;
  ownerEmail: string;
  env: 'live_global' | 'live_us' | 'testnet';
  claimedAtIso: string;
}

export function normalizeBinanceEmail(email?: string | null): string {
  return String(email || '').trim().toLowerCase();
}

export function evaluateBinanceTrialLock(params: {
  existingLock: BinanceTrialLockRecord | null | undefined;
  callerEmail: string;
  isExempt: boolean; // Admin or Free allowlisted account
}): {
  allowed: boolean;
  shouldRecordLock: boolean;
  reason?: string;
} {
  const cleanEmail = normalizeBinanceEmail(params.callerEmail);
  if (params.isExempt) {
    return { allowed: true, shouldRecordLock: false };
  }

  if (!params.existingLock) {
    return { allowed: true, shouldRecordLock: Boolean(cleanEmail) };
  }

  if (normalizeBinanceEmail(params.existingLock.ownerEmail) === cleanEmail) {
    return { allowed: true, shouldRecordLock: false };
  }

  return {
    allowed: false,
    shouldRecordLock: false,
    reason:
      'This Binance account has already claimed its 15-day free trial under a different Google account. Please sign in with your original account or enroll a paid Real Bot plan.',
  };
}
