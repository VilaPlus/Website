import { ArrowLeft, ArrowRight, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { useContent } from '../../content/store';
import { getRecommendations, type QuizAnswers } from '../../lib/quiz';
import styles from './Services.module.css';

export function Quiz({ onPick }: { onPick: (category: string) => void }) {
  const { quiz } = useContent();
  const steps = quiz.steps;
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<QuizAnswers>({});
  const done = step >= steps.length;
  const current = steps[Math.min(step, steps.length - 1)];
  const value = answers[current.key];

  const choose = (v: string) => {
    setAnswers((a) => ({ ...a, [current.key]: v }));
    window.setTimeout(() => setStep((s) => Math.min(s + 1, steps.length)), 260);
  };

  const results = done ? getRecommendations(quiz, answers) : [];

  return (
    <div className={styles.quiz}>
      <div className={styles.quizTop}>
        <span className={styles.quizCount}>
          {done ? 'Resultado' : `Pergunta ${String(step + 1).padStart(2, '0')} / ${String(steps.length).padStart(2, '0')}`}
        </span>
        <div className={styles.quizProgress} aria-hidden>
          <span style={{ transform: `scaleX(${Math.min(step, steps.length) / steps.length})` }} />
        </div>
      </div>

      {!done ? (
        <div key={step} className={styles.quizStep}>
          <h3 className={styles.quizQuestion} id="quiz-q">
            {current.question}
          </h3>
          <div className={styles.quizOptions} role="radiogroup" aria-labelledby="quiz-q">
            {current.options.map((o, i) => (
              <button
                key={o.value}
                type="button"
                role="radio"
                aria-checked={value === o.value}
                className={styles.quizOption}
                onClick={() => choose(o.value)}
              >
                <span className={styles.quizLetter}>{String.fromCharCode(65 + i)}</span>
                <span>{o.label}</span>
                <ArrowRight aria-hidden className={styles.quizArrow} />
              </button>
            ))}
          </div>
          {step > 0 && (
            <button type="button" className="link-arrow" onClick={() => setStep((s) => s - 1)}>
              <ArrowLeft aria-hidden /> Voltar
            </button>
          )}
        </div>
      ) : (
        <div className={styles.quizStep} aria-live="polite">
          <h3 className={styles.quizQuestion}>Recomendamos para ti</h3>
          <ol className={styles.quizResults}>
            {results.map((r, i) => (
              <li key={r.label}>
                <button type="button" onClick={() => onPick(r.category)}>
                  <span className={styles.quizLetter}>{String(i + 1).padStart(2, '0')}</span>
                  {r.label}
                  <ArrowRight aria-hidden className={styles.quizArrow} />
                </button>
              </li>
            ))}
          </ol>
          <div className="btn-row">
            <a className="btn btn--dark btn--sm" href="#horarios-aulas">
              Ver horário das aulas
            </a>
            <button
              type="button"
              className="btn btn--sm"
              onClick={() => {
                setAnswers({});
                setStep(0);
              }}
            >
              <RotateCcw aria-hidden /> Recomeçar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
