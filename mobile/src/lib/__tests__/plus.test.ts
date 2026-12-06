import { describe, expect, test } from '@jest/globals';

import { describePackage, featuresFor, freeTrial, type PackageLike, PLUS_FEATURES, SAMPLE_PACKAGES, sortPackages } from '../plus';

const [annual, lifetime] = SAMPLE_PACKAGES;

describe('freeTrial', () => {
  test('describes free intro periods', () => {
    expect(freeTrial({ price: 0, periodUnit: 'DAY', periodNumberOfUnits: 7 })).toEqual({ adjective: '7-day', duration: '7 days' });
    expect(freeTrial({ price: 0, periodUnit: 'WEEK', periodNumberOfUnits: 1 })).toEqual({ adjective: '1-week', duration: '1 week' });
  });
  test('ignores paid intro prices and missing ones', () => {
    expect(freeTrial({ price: 0.99, periodUnit: 'MONTH', periodNumberOfUnits: 1 })).toBeNull();
    expect(freeTrial(null)).toBeNull();
  });
});

describe('describePackage', () => {
  test('annual with a trial', () => {
    expect(describePackage(annual)).toEqual({
      title: 'Yearly',
      badge: '7 days free',
      priceLine: '$19.99/year',
      detail: 'just $1.67/month',
      cta: 'Start 7-day free trial',
      finePrint: expect.stringMatching(/^Free for 7 days, then \$19\.99\/year\. Renews automatically/),
    });
  });

  test('annual when the trial was already used', () => {
    const d = describePackage(annual, false);
    expect(d.cta).toBe('Subscribe');
    expect(d.badge).toBe('Best value');
    expect(d.finePrint).toMatch(/^\$19\.99\/year\. Renews automatically/);
  });

  test('monthly has no per-month detail', () => {
    const monthly: PackageLike = { identifier: '$rc_monthly', packageType: 'MONTHLY', product: { identifier: 'plus_monthly', priceString: '$2.99', pricePerMonthString: '$2.99', introPrice: null } };
    expect(describePackage(monthly)).toMatchObject({ title: 'Monthly', priceLine: '$2.99/month', detail: null, badge: null });
  });

  test('lifetime', () => {
    expect(describePackage(lifetime)).toMatchObject({ title: 'Lifetime', priceLine: '$39.99 once', cta: 'Unlock Plus forever' });
  });
});

test('sortPackages puts annual first and lifetime last', () => {
  const monthly = { ...annual, identifier: 'm', packageType: 'MONTHLY' };
  expect(sortPackages([lifetime, monthly, annual]).map((p) => p.packageType)).toEqual(['ANNUAL', 'MONTHLY', 'LIFETIME']);
});

test('featuresFor moves the highlighted feature first', () => {
  expect(featuresFor('export')[0].id).toBe('export');
  expect(featuresFor('export')).toHaveLength(PLUS_FEATURES.length);
  expect(featuresFor('nope')).toBe(PLUS_FEATURES);
});
