import {
  calculateFreshness,
  isConsequentialGuide,
  publicReliabilityNotice,
  type FreshnessRecord,
  type FreshnessResourceType,
  type Volatility,
} from '#lib/freshness';

export function publicResourceMeta(
  record: FreshnessRecord,
  options: { type: FreshnessResourceType; category?: string; fallbackVolatility?: Volatility },
) {
  const freshness = calculateFreshness(record, { fallbackVolatility: options.fallbackVolatility });
  const consequential = options.type === 'document'
    || options.type === 'calendar_event'
    || (options.type === 'guide' && isConsequentialGuide(options.category ?? ''));
  return {
    lastVerifiedAt: freshness.lastVerifiedAt,
    verifiedBy: freshness.lastVerifiedAt ? record.verifiedBy?.trim() || null : null,
    notice: publicReliabilityNotice({
      reviewStatus: freshness.reviewStatus,
      verificationStatus: freshness.verificationStatus,
      consequential,
      hasRecordedVerification: Boolean(freshness.lastVerifiedAt),
    }),
  };
}
