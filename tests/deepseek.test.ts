import { expect, it } from 'vitest';
import { HttpVision } from '../apps/api/src/analysis/provider';
import type { AiConfig } from '../apps/api/src/analysis/config';
const config: AiConfig = {
  enabled: true,
  baseUrl: 'https://api.deepseek.com',
  model: 'deepseek-flash',
  apiMode: 'chat',
  apiKey: 'test-secret',
  dailyBudget: 2,
  monthlyBudget: 10,
  pageReserveUsd: 0.25,
};
it('sends DeepSeek vision through chat JSON mode and reads token usage', async () => {
  const transport: typeof fetch = async (url, init) => {
    expect(url).toBe('https://api.deepseek.com/chat/completions');
    const body = JSON.parse(String(init?.body));
    expect(body.model).toBe('deepseek-flash');
    expect(body.thinking).toEqual({ type: 'disabled' });
    expect(body.response_format).toEqual({ type: 'json_object' });
    expect(body.messages[0].content[0].text).toContain('JSON');
    expect(body.messages[0].content[1].image_url.url).toBe(
      'data:image/jpeg;base64,' + Buffer.from('fixture').toString('base64'),
    );
    return Response.json({
      choices: [
        {
          message: {
            content: JSON.stringify({
              questions: [],
              coverageNotes: ['请人工核对'],
            }),
          },
        },
      ],
      usage: { prompt_tokens: 12, completion_tokens: 8 },
    });
  };
  const result = await new HttpVision(transport).analyzePage(
    Buffer.from('fixture'),
    'mixed',
    config,
    'request-id',
  );
  expect(result.result.coverageNotes).toEqual(['请人工核对']);
  expect(result.inputTokens).toBe(12);
  expect(result.outputTokens).toBe(8);
});
it('does not send DeepSeek-only options to other chat providers', async () => {
  const transport: typeof fetch = async (_url, init) => {
    expect(JSON.parse(String(init?.body))).not.toHaveProperty('thinking');
    return Response.json({
      choices: [
        { message: { content: '{"questions":[],"coverageNotes":[]}' } },
      ],
    });
  };
  await new HttpVision(transport).analyzePage(
    Buffer.from('fixture'),
    'mixed',
    { ...config, baseUrl: 'https://api.openai.com/v1' },
    'request-id',
  );
});
it('rejects failed API calls without exposing provider error bodies', async () => {
  const transport: typeof fetch = async () =>
    new Response('test-secret', { status: 401 });
  await expect(
    new HttpVision(transport).analyzePage(
      Buffer.from('fixture'),
      'mixed',
      config,
      'request-id',
    ),
  ).rejects.toThrow('PROVIDER_HTTP_401');
});
it('rejects empty or malformed recognition instead of treating it as success', async () => {
  for (const content of ['', '{}', '{"questions":[{"questionNo":"1"}]}']) {
    const transport: typeof fetch = async () =>
      Response.json({ choices: [{ message: { content } }] });
    await expect(
      new HttpVision(transport).analyzePage(
        Buffer.from('fixture'),
        'mixed',
        config,
        'request-id',
      ),
    ).rejects.toThrow();
  }
});

it('uses the WeChat gateway path and exact model ID with images', async () => {
  const transport: typeof fetch = async (url, init) => {
    expect(url).toBe(
      'https://chatapi.weixin.qq.com/openai/v1/chat/completions',
    );
    const body = JSON.parse(String(init?.body));
    expect(body.model).toBe('Deepseek-v4-flash');
    expect(body.thinking).toEqual({ type: 'disabled' });
    expect(body.messages[0].content[1].type).toBe('image_url');
    return Response.json({
      choices: [
        { message: { content: '{"questions":[],"coverageNotes":[]}' } },
      ],
    });
  };
  await new HttpVision(transport).analyzePage(
    Buffer.from('fixture'),
    'mixed',
    {
      ...config,
      baseUrl: 'https://chatapi.weixin.qq.com/openai/v1',
      model: 'Deepseek-v4-flash',
    },
    'request-id',
  );
});
