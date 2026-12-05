import { compute } from './heavy.js';
export type PrintQuestion = {
  questionNo: string;
  cleanStemText: string | null;
  cleanAnswerText: string | null;
};
export async function makePdfs(
  root: string,
  key: string,
  title: string,
  questions: PrintQuestion[],
): Promise<{ worksheet: string; answers: string }> {
  return compute({ op: 'pdf', root, key, title, questions });
}
