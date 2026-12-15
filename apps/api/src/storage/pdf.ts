import { compute } from './heavy.js';
import type { PrintQuestion, PrintSpacing } from './pdf-render.js';
export type { PrintQuestion, PrintSpacing };
export async function makePdfs(
  root: string,
  key: string,
  title: string,
  questions: PrintQuestion[],
  spacing: PrintSpacing = 'standard',
): Promise<{ worksheet: string; answers: string }> {
  return compute({ op: 'pdf', root, key, title, questions, spacing });
}
