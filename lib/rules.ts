import { ALL_ITEMS, itemLabel } from './checklist';
import type { Inspection, Violation } from './types';

const C_REPORT = '49 CFR §396.11(a)';
const C_DEFECTS = '49 CFR §396.11(b)';
const C_SIGNATURE = '49 CFR §396.11(c)(1)';
const C_REPAIRS = '49 CFR §396.11(c)(2)';
const C_PRIOR = '49 CFR §396.13(a)';

export function evaluate(
  inspection: Inspection,
  priorSubmitted: Inspection | undefined,
): Violation[] {
  const violations: Violation[] = [];
  const answered = new Map(inspection.items.map((i) => [i.itemId, i]));

  for (const item of ALL_ITEMS) {
    if (!answered.has(item.id)) {
      violations.push({
        rule: 'MISSING_ITEM',
        citation: C_REPORT,
        message: `\u201C${item.label}\u201D has not been checked. Every listed component must be reported on before submission.`,
        severity: 'fix',
      });
    }
  }

  for (const item of inspection.items) {
    if (item.status !== 'defect') continue;
    if (!item.note || item.note.trim().length === 0) {
      violations.push({
        rule: 'DEFECT_NOTE_REQUIRED',
        citation: C_DEFECTS,
        message: `A defect on \u201C${itemLabel(item.itemId)}\u201D is marked without a description. Describe the deficiency in the report.`,
        severity: 'fix',
      });
    }
    if (item.severity === 'serious' && !item.repaired) {
      violations.push({
        rule: 'SERIOUS_DEFECT_OPEN',
        citation: C_REPORT,
        message: `Open serious defect on \u201C${itemLabel(item.itemId)}\u201D. The vehicle may not be operated until it is repaired.`,
        severity: 'block',
      });
    }
    if (item.severity === 'serious' && item.repaired && !item.repairCertifiedBy) {
      violations.push({
        rule: 'REPAIR_NOT_CERTIFIED',
        citation: C_REPAIRS,
        message: `Repair on \u201C${itemLabel(item.itemId)}\u201D is not certified by a mechanically qualified person.`,
        severity: 'block',
      });
    }
  }

  if (!inspection.signedAt) {
    violations.push({
      rule: 'DRIVER_NOT_CERTIFIED',
      citation: C_SIGNATURE,
      message: 'The driver has not signed the report. The report is incomplete without the driver\u2019s certification.',
      severity: 'block',
    });
  }

  if (priorSubmitted && priorSubmitted.id !== inspection.id) {
    const priorOpen = priorSubmitted.items.filter(
      (i) => i.status === 'defect' && i.severity === 'serious' && !i.repaired,
    );
    const currentItems = new Map(inspection.items.map((i) => [i.itemId, i]));
    for (const defect of priorOpen) {
      const current = currentItems.get(defect.itemId);
      const resolved = current?.status === 'ok' || current?.repaired;
      if (!resolved) {
        violations.push({
          rule: 'PRIOR_DEFECT_UNRESOLVED',
          citation: C_PRIOR,
          message: `The previous report listed an unrepaired serious defect on \u201C${itemLabel(defect.itemId)}\u201D. Resolve or repair it before dispatch.`,
          severity: 'block',
        });
      }
    }
  }

  return violations;
}

export function hasBlockers(violations: Violation[]): boolean {
  return violations.some((v) => v.severity === 'block');
}

export function isReady(inspection: Inspection, priorSubmitted: Inspection | undefined): boolean {
  return !hasBlockers(evaluate(inspection, priorSubmitted));
}
