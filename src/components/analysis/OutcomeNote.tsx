import { useEffect, useState } from 'react';
import type { Dish, OutcomeDirection, OutcomeRecord } from '../../types';
import { useApp } from '../../context/AppContext';
import { loadOutcomes, saveOutcome, summariseOutcomes } from '../../services/outcomes/outcomes';
import { Button } from '../common/Button';

const CHOICES: Array<{ value: OutcomeDirection; label: 'outcome.more' | 'outcome.about' | 'outcome.less' }> = [
  { value: 'more', label: 'outcome.more' },
  { value: 'about', label: 'outcome.about' },
  { value: 'less', label: 'outcome.less' },
];

/** A private, optional note about a dish. It never touches glucose or a dose. */
export function OutcomeNote({ dish }: { dish: Dish }) {
  const { t, notify } = useApp();
  const [records, setRecords] = useState<OutcomeRecord[]>([]);
  const [choice, setChoice] = useState<OutcomeDirection | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void loadOutcomes(dish.name).then((items) => {
      if (active) setRecords(items);
    });
    return () => {
      active = false;
    };
  }, [dish.name]);

  const summary = summariseOutcomes(records);

  const save = async () => {
    if (!choice || busy) return;
    setBusy(true);
    const saved = await saveOutcome(dish.name, choice, note);
    setBusy(false);
    if (!saved) {
      notify(t('outcome.failed'), 'error');
      return;
    }
    setRecords((current) => [saved, ...current]);
    setChoice(null);
    setNote('');
    notify(t('outcome.saved'), 'success');
  };

  return (
    <section className="panel outcome-note" aria-labelledby="outcome-title">
      <div className="outcome-head">
        <div>
          <h2 id="outcome-title">{t('outcome.title')}</h2>
          <p className="muted">{t('outcome.subtitle')}</p>
        </div>
      </div>

      <div className="outcome-choices" role="group" aria-label={t('outcome.title')}>
        {CHOICES.map((item) => (
          <button
            key={item.value}
            type="button"
            className={choice === item.value ? 'outcome-choice outcome-choice-active' : 'outcome-choice'}
            aria-pressed={choice === item.value}
            onClick={() => setChoice(item.value)}
          >
            {t(item.label)}
          </button>
        ))}
      </div>

      <label className="field outcome-field">
        <span>{t('outcome.note')}</span>
        <textarea
          value={note}
          maxLength={400}
          rows={2}
          placeholder={t('outcome.notePlaceholder')}
          onChange={(event) => setNote(event.target.value)}
        />
      </label>

      <Button variant="secondary" onClick={() => void save()} disabled={!choice || busy}>
        {t('outcome.save')}
      </Button>

      {summary ? (
        <p className="outcome-summary" role="status">
          {t('outcome.summary', {
            count: summary.count,
            more: summary.more,
            about: summary.about,
            less: summary.less,
          })}{' '}
          <span className="muted">{t('outcome.caveat')}</span>
        </p>
      ) : null}
    </section>
  );
}
