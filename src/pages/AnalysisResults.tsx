import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { AnalysisView } from '../components/analysis/AnalysisView';
import { DishEditor } from '../components/analysis/DishEditor';
import { OutcomeNote } from '../components/analysis/OutcomeNote';

export function AnalysisResults() {
  const { t, currentDish, setCurrentDish } = useApp();
  const [editorOpen, setEditorOpen] = useState(false);

  if (!currentDish) {
    return (
      <div className="page stack-lg">
        <header className="page-head">
          <p className="eyebrow">{t('results.title')}</p>
          <h1>{t('results.noResult')}</h1>
        </header>
        <div className="empty-state">
          <p>{t('dashboard.recentEmpty')}</p>
          <div className="result-actions">
            <Link to="/scan" className="btn btn-primary btn-md">
              {t('nav.scan')}
            </Link>
            <Link to="/manual" className="btn btn-secondary btn-md">
              {t('nav.manual')}
            </Link>
            <Link to="/library" className="btn btn-ghost btn-md">
              {t('nav.library')}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <AnalysisView
        dish={currentDish}
        onDishChange={setCurrentDish}
        onEdit={() => setEditorOpen(true)}
      />
      <OutcomeNote dish={currentDish} />
      <DishEditor
        open={editorOpen}
        dish={currentDish}
        onClose={() => setEditorOpen(false)}
        onSave={(updated) => setCurrentDish(updated)}
      />
    </div>
  );
}
