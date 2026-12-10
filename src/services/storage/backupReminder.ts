/** Local backup reminder. All state stays in this browser. */

const LAST_KEY = 'sokerimenu.backup.last';
const FIRST_KEY = 'sokerimenu.backup.first';
const SNOOZE_KEY = 'sokerimenu.backup.snooze';

const DAY = 24 * 60 * 60 * 1000;
const FIRST_WAIT = 3 * DAY;
const MAX_AGE = 7 * DAY;
const SNOOZE = 7 * DAY;

function read(key: string): number | null {
  try {
    const value = Number(localStorage.getItem(key));
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

function write(key: string, value: number): void {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    /* storage can be blocked; the reminder then stays hidden */
  }
}

export function markBackupExported(): void {
  write(LAST_KEY, Date.now());
}

export function snoozeBackupReminder(): void {
  write(SNOOZE_KEY, Date.now());
}

export function resetBackupReminder(): void {
  for (const key of [LAST_KEY, FIRST_KEY, SNOOZE_KEY]) {
    try {
      localStorage.removeItem(key);
    } catch {
      /* storage can be blocked */
    }
  }
}

/** Show a reminder only for data that is a few days old and has no recent backup. */
export function shouldShowBackupReminder(hasData: boolean): boolean {
  if (!hasData) return false;
  const now = Date.now();
  const snoozed = read(SNOOZE_KEY);
  if (snoozed !== null && now - snoozed < SNOOZE) return false;

  let first = read(FIRST_KEY);
  if (first === null) {
    first = now;
    write(FIRST_KEY, first);
  }
  if (now - first < FIRST_WAIT) return false;

  const last = read(LAST_KEY);
  return last === null || now - last > MAX_AGE;
}
