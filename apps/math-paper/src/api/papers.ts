import type { PaperDetail, PaperSummary, MistakeView } from '@math/shared';
import { apiUrl, request } from './client';

export async function getPaper(id: string): Promise<PaperDetail> {
  const detail = await request<PaperDetail>(`/math/papers/${id}`);
  return {
    ...detail,
    pages: detail.pages.map((page) => ({
      ...page,
      imageUrl: apiUrl(page.imageUrl),
      originalUrl: apiUrl(page.originalUrl),
    })),
  };
}

export const listPapers = (childId?: string) =>
  request<{ papers: PaperSummary[] }>(
    `/math/papers${childId ? '?childId=' + childId : ''}`,
  );

export async function getMistakes(query: URLSearchParams) {
  const result = await request<{
    total: number;
    page: number;
    items: MistakeView[];
  }>(`/math/mistakes?${query}`);
  return {
    ...result,
    items: result.items.map((item) => ({
      ...item,
      imageUrl: apiUrl(item.imageUrl),
    })),
  };
}

export async function uploadPage(paperId: string, file: File) {
  const data = new FormData();
  data.append('file', file);
  return request<{ duplicate: boolean }>(`/math/papers/${paperId}/pages`, {
    method: 'POST',
    body: data,
  });
}
