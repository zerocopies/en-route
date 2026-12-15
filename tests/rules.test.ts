import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, hasBlockers } from '../lib/rules';
import { ALL_ITEMS } from '../lib/checklist';
import type { Inspection, InspectionItem } from '../lib/types';

function baseInspection(): Inspection {
  return {
    id: 'test-1',
    createdAt: '2026-01-10T07:30:00.000Z',
    driver: 'Dana Reyes',
    vehicleIds: ['v-peterbilt-1042'],
    items: ALL_ITEMS.map((item) => ({ itemId: item.id, status: 'ok' })),
    signedAt: '2026-01-10T07:45:00.000Z',
    status: 'draft',
  };
}

function defect(overrides: Partial<InspectionItem>): InspectionItem {
  return {
    itemId: 'brakes-service',
    status: 'defect',
    note: 'Left brake chamber leaking air, losing pressure.',
    severity: 'serious',
    ...overrides,
  };
}

describe('evaluate — §396.11(a) reporting completeness', () => {
  it('flags every unanswered checklist item individually', () => {
    const insp = baseInspection();
    insp.items = insp.items.filter((i) => !['tires', 'horn', 'wipers'].includes(i.itemId));
    const violations = evaluate(insp, undefined);
    const missing = violations.filter((v) => v.rule === 'MISSING_ITEM');
    assert.equal(missing.length, 3);
    assert.ok(missing.every((v) => v.severity === 'fix'));
    assert.ok(missing.every((v) => v.citation.includes('396.11(a)')));
  });

  it('passes a fully answered report with no defects', () => {
    const violations = evaluate(baseInspection(), undefined);
    assert.deepEqual(violations, []);
  });

  it('does not require a note for N/A items', () => {
    const insp = baseInspection();
    insp.items = insp.items.map((i) =>
      i.itemId === 'trailer-kingpin' ? { ...i, status: 'na' } : i,
    );
    assert.deepEqual(evaluate(insp, undefined), []);
  });
});

describe('evaluate — §396.11(b) defect descriptions', () => {
  it('requires a description for any defect', () => {
    const insp = baseInspection();
    insp.items = insp.items.map((i) => (i.itemId === 'tires' ? defect({ itemId: 'tires', note: undefined }) : i));
    const violations = evaluate(insp, undefined);
    const noteViolations = violations.filter((v) => v.rule === 'DEFECT_NOTE_REQUIRED');
    assert.equal(noteViolations.length, 1);
    assert.equal(noteViolations[0].citation, '49 CFR §396.11(b)');
  });

  it('accepts a blank-string note as missing, not as described', () => {
    const insp = baseInspection();
    insp.items = insp.items.map((i) => (i.itemId === 'tires' ? defect({ itemId: 'tires', note: '   ' }) : i));
    assert.ok(evaluate(insp, undefined).some((v) => v.rule === 'DEFECT_NOTE_REQUIRED'));
  });
});

describe('evaluate — serious defects and §396.11(c)(2) repair certification', () => {
  it('blocks dispatch on an unrepaired serious defect', () => {
    const insp = baseInspection();
    insp.items = insp.items.map((i) => (i.itemId === 'brakes-service' ? defect({}) : i));
    const violations = evaluate(insp, undefined);
    assert.ok(violations.some((v) => v.rule === 'SERIOUS_DEFECT_OPEN' && v.severity === 'block'));
    assert.equal(hasBlockers(violations), true);
  });

  it('does not block on a minor defect', () => {
    const insp = baseInspection();
    insp.items = insp.items.map((i) => (i.itemId === 'tires' ? defect({ itemId: 'tires', severity: 'minor' }) : i));
    const violations = evaluate(insp, undefined);
    assert.equal(hasBlockers(violations), false);
  });

  it('blocks a serious repair without a certifier name', () => {
    const insp = baseInspection();
    insp.items = insp.items.map((i) => (i.itemId === 'brakes-service' ? defect({ repaired: true }) : i));
    const violations = evaluate(insp, undefined);
    assert.ok(violations.some((v) => v.rule === 'REPAIR_NOT_CERTIFIED' && v.severity === 'block'));
    assert.equal(hasBlockers(violations), true);
  });

  it('clears blockers once the repair is certified', () => {
    const insp = baseInspection();
    insp.items = insp.items.map((i) =>
      i.itemId === 'brakes-service' ? defect({ repaired: true, repairCertifiedBy: 'M. Okafor' }) : i,
    );
    assert.equal(hasBlockers(evaluate(insp, undefined)), false);
  });
});

describe('evaluate — §396.11(c)(1) driver certification', () => {
  it('blocks an unsigned report', () => {
    const insp = baseInspection();
    delete insp.signedAt;
    const violations = evaluate(insp, undefined);
    assert.ok(violations.some((v) => v.rule === 'DRIVER_NOT_CERTIFIED' && v.severity === 'block'));
  });

  it('stops requiring the signature once signedAt is set', () => {
    const insp = baseInspection();
    insp.signedAt = '2026-01-10T07:45:00.000Z';
    assert.deepEqual(evaluate(insp, undefined), []);
  });
});

describe('evaluate — §396.13(a) prior-report carryover', () => {
  function priorWithOpenSerious(): Inspection {
    const prior = baseInspection();
    prior.id = 'prior-1';
    prior.status = 'submitted';
    prior.createdAt = '2026-01-09T18:00:00.000Z';
    prior.signedAt = '2026-01-09T18:05:00.000Z';
    prior.items = prior.items.map((i) => (i.itemId === 'brakes-service' ? defect({}) : i));
    return prior;
  }

  it('blocks dispatch while a prior serious defect is neither marked ok nor repaired', () => {
    const insp = baseInspection();
    insp.items = insp.items.map((i) => (i.itemId === 'brakes-service' ? defect({}) : i));
    const violations = evaluate(insp, priorWithOpenSerious());
    assert.ok(violations.some((v) => v.rule === 'PRIOR_DEFECT_UNRESOLVED' && v.severity === 'block'));
  });

  it('accepts the prior defect resolved by a fresh OK check', () => {
    const insp = baseInspection();
    insp.items = insp.items.map((i) =>
      i.itemId === 'brakes-service' ? { ...i, status: 'ok', note: 'Chamber replaced, holds pressure.' } : i,
    );
    assert.deepEqual(evaluate(insp, priorWithOpenSerious()), []);
  });

  it('accepts the prior defect resolved by a certified repair on this report', () => {
    const insp = baseInspection();
    insp.items = insp.items.map((i) =>
      i.itemId === 'brakes-service' ? defect({ repaired: true, repairCertifiedBy: 'M. Okafor' }) : i,
    );
    assert.equal(hasBlockers(evaluate(insp, priorWithOpenSerious())), false);
  });

  it('ignores prior reports for other vehicles', () => {
    const prior = priorWithOpenSerious();
    prior.vehicleIds = ['v-freightliner-1188'];
    assert.deepEqual(evaluate(baseInspection(), prior), []);
  });

  it('ignores a prior report for the same inspection being re-reviewed', () => {
    const self = baseInspection();
    self.items = self.items.map((i) => (i.itemId === 'brakes-service' ? defect({}) : i));
    assert.ok(!evaluate(self, self).some((v) => v.rule === 'PRIOR_DEFECT_UNRESOLVED'));
  });
});

describe('hasBlockers', () => {
  it('is false with only fix-level violations', () => {
    const insp = baseInspection();
    insp.items = insp.items.filter((i) => i.itemId !== 'horn');
    assert.equal(hasBlockers(evaluate(insp, undefined)), false);
  });
});
