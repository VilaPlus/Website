import type { Content } from '../content/types';

export type QuizAnswers = Record<string, string>;

export interface Recommendation {
  label: string;
  /** Categoria da página de serviços para onde o botão leva. */
  category: string;
}

/** As regras só distinguem inferiores, superiores e geral: "abdominais" conta como geral. */
const focusKey = (f: string) => (f === 'inferiores' || f === 'superiores' ? f : 'geral');

export const ruleKey = (goal: string, format: string, focus: string) => `${goal}|${format}|${focusKey(focus)}`;

export function getRecommendations(quiz: Pick<Content['quiz'], 'rules' | 'results'>, a: QuizAnswers): Recommendation[] {
  const ids = quiz.rules[ruleKey(a.goal, a.format, a.focus)] ?? [];
  return ids.map((id) => quiz.results.find((r) => r.id === id)).filter((r) => r !== undefined);
}
