import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Button } from '../components/common/Button';

interface Question {
  q: string;
  why: string;
}

const QUESTIONS: Record<'en' | 'tr', Question[]> = {
  en: [
    {
      q: 'How much does one portion weigh?',
      why: 'A weight turns a guess into a range you can check against your own records.',
    },
    {
      q: 'Does it come with bread, rice or a side?',
      why: 'These often arrive unlisted, or are written as a separate line.',
    },
    {
      q: 'What is in the sauce or dressing?',
      why: 'Sauces can add sugar, oil and starch that the menu does not name.',
    },
    {
      q: 'Is there sugar in the drink, and can it be unsweetened?',
      why: 'A sweet drink can add more carbohydrate than the dish.',
    },
    {
      q: 'How is it cooked, and is oil or butter added?',
      why: 'The cooking method changes the fat and the energy, not only the taste.',
    },
    {
      q: 'Can I get a refill, and is it the same size?',
      why: 'A second glass is a second portion.',
    },
    {
      q: 'Can the kitchen confirm the ingredients?',
      why: 'Allergens and hidden ingredients are a kitchen question, not a menu question.',
    },
  ],
  tr: [
    {
      q: 'Bir porsiyon kaç gram?',
      why: 'Gram bilgisi, tahmini kendi kayıtlarınızla karşılaştırabileceğiniz bir aralığa çevirir.',
    },
    {
      q: 'Yanında ekmek, pilav veya garnitür var mı?',
      why: 'Bunlar çoğu zaman ayrı bir satırda yazılır ya da hiç yazılmaz.',
    },
    {
      q: 'Sosun veya salata sosunun içinde ne var?',
      why: 'Soslar, menüde yazmayan şeker, yağ ve nişasta ekleyebilir.',
    },
    {
      q: 'İçecekte şeker var mı, şekersiz olabilir mi?',
      why: 'Şekerli bir içecek, yemekten daha fazla karbonhidrat ekleyebilir.',
    },
    {
      q: 'Nasıl pişiriliyor, yağ veya tereyağı ekleniyor mu?',
      why: 'Pişirme yöntemi yalnızca lezzeti değil, yağ miktarını ve enerjiyi de değiştirir.',
    },
    {
      q: 'İçecek yeniden doldurulabilir mi, aynı boyutta mı?',
      why: 'İkinci bardak, ikinci porsiyondur.',
    },
    {
      q: 'Mutfak malzemeleri doğrulayabilir mi?',
      why: 'Alerjenler ve gizli malzemeler menü sorusu değil, mutfak sorusudur.',
    },
  ],
};

export function Questions() {
  const { t } = useApp();
  const [lang, setLang] = useState<'en' | 'tr'>('en');
  const questions = QUESTIONS[lang];

  return (
    <div className="page stack-lg questions-page">
      <header className="page-head">
        <p className="eyebrow">{t('nav.scan')}</p>
        <h1>{t('questions.title')}</h1>
        <p className="lead">{t('questions.subtitle')}</p>
      </header>

      <div className="questions-toolbar">
        <div className="segmented" role="group" aria-label={t('questions.langLabel')}>
          <button
            type="button"
            className={lang === 'en' ? 'segmented-item segmented-item-active' : 'segmented-item'}
            aria-pressed={lang === 'en'}
            onClick={() => setLang('en')}
          >
            {t('questions.english')}
          </button>
          <button
            type="button"
            className={lang === 'tr' ? 'segmented-item segmented-item-active' : 'segmented-item'}
            aria-pressed={lang === 'tr'}
            onClick={() => setLang('tr')}
          >
            {t('questions.turkish')}
          </button>
        </div>
        <Button variant="secondary" onClick={() => window.print()}>
          {t('questions.print')}
        </Button>
      </div>

      <section className="question-card" lang={lang}>
        <p className="eyebrow">SokeriMenu</p>
        <h2>{t('questions.title')}</h2>
        <ol className="question-list">
          {questions.map((item, index) => (
            <li key={item.q}>
              <span className="question-number" aria-hidden="true">
                {index + 1}
              </span>
              <div>
                <h3>{item.q}</h3>
                <p>{item.why}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="question-card-footer">{t('questions.footer')}</p>
      </section>
    </div>
  );
}
