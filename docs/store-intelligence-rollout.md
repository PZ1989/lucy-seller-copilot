# Store Intelligence rollout

## Implemented in this branch
- Store-oriented dashboard, tenant/session-bound Etsy stats and 30-day listing snapshot feed.
- Comparable listing cohort using exact boundaries and non-reset cumulative counters; truncated history is not treated as complete.
- 7/30/90 full-day comparisons of seller-imported daily CSV/XLSX data. Import is in-memory only, one shop/currency, no missing days treated as zero.
- Evidence-based listing alerts; redirects to existing Listing Studio, research, reporting, monitoring and automation.
- Visual Studio calls the existing authenticated image-generation endpoint, with explicit user interaction and 20-credit label. Outputs are downloadable, not auto-published.
- Integration cards are explicitly not connected until the backend implements provider authorization. Do not collect provider secrets in frontend.

## Next server work (requires private connector repository and staging)
1. Confirm production API version and paid-plan authorization; test authenticated calls with real test shop.
2. Persist daily shop metrics tenant-scoped by customer and shop; add verified receipts and Ads/Stats import adapters. Store source, timezone, currency and completeness; no fabricated Ads or visits. Extend snapshot endpoint to 180 days or use daily aggregates.
3. Add provider-specific per-customer OAuth/API-key integrations for Alura, EverBee and eRank; confirm provider SaaS usage and retention terms. Encrypt credentials server-side, enforce scopes, quotas, revocation and no cross-tenant access. No scraping.
4. Implement scheduled draft activation and job list/cancel UI, with explicit seller approval, idempotency, rate limits and audit trail.
5. Persist marketing recommendations, source evidence, action history and outcomes; compare complete prior periods with clear baseline.
6. Verify image generation/credits, rate limits, output quality and billing before production deployment.

Do not change live billing or publish listings from dashboard without explicit seller action.
