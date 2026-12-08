import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { z } from 'zod';
import { AppError } from '../modules/errors.js';
export const aiConfigSchema = z
  .object({
    enabled: z.boolean(),
    baseUrl: z.url().max(250),
    model: z.string().trim().min(1).max(100),
    apiMode: z.enum(['responses', 'chat']),
    apiKey: z.string().max(500).optional(),
    dailyBudget: z.number().min(0.01).max(100),
    monthlyBudget: z.number().min(0.01).max(1000),
    pageReserveUsd: z.number().min(0.01).max(10),
  })
  .strict();
export type AiConfig = z.infer<typeof aiConfigSchema>;
const defaults: AiConfig = {
  enabled: false,
  baseUrl: 'https://api.openai.com/v1',
  model: '',
  apiMode: 'responses',
  dailyBudget: 2,
  monthlyBudget: 10,
  pageReserveUsd: 0.25,
};
export class AiConfigs {
  constructor(readonly root: string) {}
  private dir() {
    return resolve(this.root, 'config');
  }
  private async key() {
    const path = resolve(this.dir(), 'master.key');
    await mkdir(this.dir(), { recursive: true, mode: 0o700 });
    try {
      await writeFile(path, randomBytes(32), { mode: 0o600, flag: 'wx' });
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e;
    }
    return readFile(path);
  }
  private async readKey(fileKey: string): Promise<AiConfig | null> {
    const raw = await readFile(
      resolve(this.dir(), fileKey + '.json'),
      'utf8',
    ).catch(() => null);
    if (!raw) return null;

    let saved: { config?: unknown; secret?: unknown };
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        console.warn(
          `[AiConfigs] Invalid config structure for ${fileKey}; falling back to defaults`,
        );
        return null;
      }
      saved = parsed as { config?: unknown; secret?: unknown };
    } catch (err) {
      console.warn(
        `[AiConfigs] Failed to parse config JSON for ${fileKey}; falling back to defaults (${err instanceof Error ? err.message : 'unknown error'})`,
      );
      return null;
    }

    let apiKey = '';
    if (saved.secret) {
      try {
        if (typeof saved.secret !== 'string') {
          throw new Error('INVALID_SECRET_FORMAT');
        }
        const parts = saved.secret.split('.');
        if (parts.length !== 3 || parts.some((p) => !p)) {
          throw new Error('INVALID_SECRET_SEGMENTS');
        }
        const [iv, tag, cipher] = parts.map((s) => Buffer.from(s, 'base64'));
        if (!iv || !tag || !cipher || iv.length !== 12 || tag.length !== 16) {
          throw new Error('INVALID_SECRET_LENGTH');
        }
        const decrypt = createDecipheriv('aes-256-gcm', await this.key(), iv);
        decrypt.setAuthTag(tag);
        apiKey = Buffer.concat([
          decrypt.update(cipher),
          decrypt.final(),
        ]).toString('utf8');
      } catch (err) {
        console.warn(
          `[AiConfigs] Failed to decrypt API key for ${fileKey}; degrading to empty key (${err instanceof Error ? err.message : 'unknown error'})`,
        );
        apiKey = '';
      }
    }

    const savedConfig =
      saved.config &&
      typeof saved.config === 'object' &&
      !Array.isArray(saved.config)
        ? (saved.config as Partial<AiConfig>)
        : {};
    return { ...defaults, ...savedConfig, apiKey };
  }
  private async saveKey(
    fileKey: string,
    value: AiConfig,
    existingApiKey: string,
  ): Promise<void> {
    const config = { ...value };
    let apiKey = config.apiKey || existingApiKey || '';
    if (config.enabled && !apiKey) throw new AppError(400, '请填写API密钥');
    const url = new URL(config.baseUrl);
    const hosts = (
      process.env.AI_ALLOWED_HOSTS ??
      'api.openai.com,api.deepseek.com,chatapi.weixin.qq.com,dashscope.aliyuncs.com,api.siliconflow.cn,openrouter.ai'
    ).split(',');
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      (url.port && url.port !== '443') ||
      !hosts.includes(url.hostname)
    )
      throw new AppError(
        400,
        'AI地址必须为允许的HTTPS供应商域名；自定义域名需管理员配置',
      );
    config.baseUrl = config.baseUrl.replace(/\/+$/, '');
    delete config.apiKey;
    const key = await this.key();
    let secret = '';
    if (apiKey) {
      const iv = randomBytes(12);
      const cipher = createCipheriv('aes-256-gcm', key, iv);
      const encrypted = Buffer.concat([cipher.update(apiKey), cipher.final()]);
      secret = [iv, cipher.getAuthTag(), encrypted]
        .map((b) => b.toString('base64'))
        .join('.');
    }
    apiKey = '';
    const path = resolve(this.dir(), fileKey + '.json');
    const temp = path + '.' + randomBytes(5).toString('hex');
    await writeFile(temp, JSON.stringify({ config, secret }), { mode: 0o600 });
    await rename(temp, path);
  }
  async read(parentId: string): Promise<AiConfig> {
    if (!z.uuid().safeParse(parentId).success) throw new Error('INVALID_OWNER');
    return (await this.readKey(parentId)) ?? { ...defaults };
  }
  async save(parentId: string, value: AiConfig) {
    if (!z.uuid().safeParse(parentId).success) throw new Error('INVALID_OWNER');
    const existing = await this.read(parentId);
    await this.saveKey(parentId, value, existing.apiKey ?? '');
  }
  /**
   * Read family-scoped AI settings, falling back to a legacy owner file when absent.
   */
  async readForFamily(
    familyId: string,
    legacyOwnerId?: string,
  ): Promise<AiConfig> {
    if (!z.uuid().safeParse(familyId).success) {
      throw new Error('INVALID_FAMILY');
    }
    const primary = await this.readKey(`family-${familyId}`);
    if (primary) return primary;
    if (legacyOwnerId) {
      if (!z.uuid().safeParse(legacyOwnerId).success) {
        throw new Error('INVALID_OWNER');
      }
      const legacy = await this.readKey(legacyOwnerId);
      if (legacy) return legacy;
    }
    return { ...defaults };
  }
  /**
   * Persist family-scoped AI settings to `family-<familyId>.json`, preserving existing or legacy API keys when omitted.
   */
  async saveForFamily(
    familyId: string,
    value: AiConfig,
    legacyOwnerId?: string,
  ): Promise<void> {
    if (!z.uuid().safeParse(familyId).success) {
      throw new Error('INVALID_FAMILY');
    }
    const existing = await this.readForFamily(familyId, legacyOwnerId);
    await this.saveKey(`family-${familyId}`, value, existing.apiKey ?? '');
  }
}
