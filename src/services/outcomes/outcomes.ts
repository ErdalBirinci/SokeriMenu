/**
 * A private note after a meal: did it look more, about the same or less than the
 * estimate? This is the user's own memory, not a measured error rate, and it is
 * never converted into glucose advice or a dose.
 */
import type { OutcomeDirection, OutcomeRecord } from '../../types';
import { createId, nowIso } from '../../utils/id';
import { getAll, putRecord } from '../storage/db';

/** A stable key for a dish name, so a re-analysis still finds earlier notes. */
export function dishKey(name: string): string {
  return name
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'I')
    .replace(/ş/g, 's')
    .replace(/Ş/g, 'S')
    .replace(/ğ/g, 'g')
    .replace(/Ğ/g, 'G')
    .replace(/ç/g, 'c')
    .replace(/Ç/g, 'C')
    .replace(/ö/g, 'o')
    .replace(/Ö/g, 'O')
    .replace(/ü/g, 'u')
    .replace(/Ü/g, 'U')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('en')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export interface OutcomeSummary {
  count: number;
  more: number;
  about: number;
  less: number;
}

/** Fewer than three notes cannot make a pattern, so nothing is shown. */
export function summariseOutcomes(records: OutcomeRecord[]): OutcomeSummary | null {
  if (records.length < 3) return null;
  return {
    count: records.length,
    more: records.filter((record) => record.direction === 'more').length,
    about: records.filter((record) => record.direction === 'about').length,
    less: records.filter((record) => record.direction === 'less').length,
  };
}

export async function loadAllOutcomes(): Promise<OutcomeRecord[]> {
  const all = await getAll<OutcomeRecord>('outcomes');
  return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function loadOutcomes(dishName: string): Promise<OutcomeRecord[]> {
  const key = dishKey(dishName);
  if (!key) return [];
  const all = await getAll<OutcomeRecord>('outcomes');
  return all
    .filter((record) => record.dishKey === key)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function saveOutcome(
  dishName: string,
  direction: OutcomeDirection,
  note = '',
): Promise<OutcomeRecord | null> {
  const key = dishKey(dishName);
  if (!key) return null;
  const record: OutcomeRecord = {
    id: createId('outcome'),
    dishKey: key,
    dishName: dishName.trim().slice(0, 120),
    direction,
    note: note.replace(/\s+/g, ' ').trim().slice(0, 400),
    createdAt: nowIso(),
  };
  const stored = await putRecord('outcomes', record);
  return stored ? record : null;
}
