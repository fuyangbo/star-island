import { request } from './client';

export const analysisConsent =
  '将整份试卷图片发送给已配置的云端 AI，使用平台额度或产生费用。请先遮挡姓名、学校等隐私。识别结果仍需家长确认后才会进入错题库。是否开始？';

export function startPaperAnalysis(paperId: string, requestKey: string) {
  return request<{ id: string; state: string }>(
    `/math/papers/${paperId}/analyze`,
    {
      method: 'POST',
      body: JSON.stringify({ requestKey, consentCloud: true, consentCost: true }),
    },
  );
}
