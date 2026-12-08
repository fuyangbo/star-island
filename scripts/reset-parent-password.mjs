#!/usr/bin/env node
/**
 * 家长账号密码应急重置 CLI 工具
 *
 * 用法：
 *   node scripts/reset-parent-password.mjs --email parent@example.com --password 'NewStrongPassword123'
 *   # 或通过环境变量（避免密码留在 shell 历史中）：
 *   RESET_EMAIL=parent@example.com RESET_PASSWORD='NewStrongPassword123' node scripts/reset-parent-password.mjs
 */
import { fileURLToPath } from 'node:url';
import argon2 from 'argon2';
import { PrismaClient } from '@prisma/client';

export const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
};

export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 128;

/**
 * 解析命令行参数或环境变量中的 email 与 password。
 */
export function parseResetArgs(argv = process.argv.slice(2), env = process.env) {
  let email = (env.RESET_EMAIL ?? '').trim();
  let password = env.RESET_PASSWORD ?? '';

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--email' && argv[i + 1]) {
      email = argv[i + 1].trim();
      i += 1;
    } else if (token?.startsWith('--email=')) {
      email = token.slice('--email='.length).trim();
    } else if (token === '--password' && argv[i + 1]) {
      password = argv[i + 1];
      i += 1;
    } else if (token?.startsWith('--password=')) {
      password = token.slice('--password='.length);
    }
  }

  return {
    email: email.toLowerCase(),
    password,
  };
}

/**
 * 使用与后端一致的 Argon2id 参数更新用户密码，并吊销该用户所有现有会话。
 */
export async function resetParentPassword(db, { email, password }) {
  const normalizedEmail = String(email ?? '').trim().toLowerCase();
  if (!normalizedEmail || !normalizedEmail.includes('@')) {
    throw new Error('请提供有效的家长邮箱地址（--email 或 RESET_EMAIL）');
  }
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`新密码长度不能少于 ${MIN_PASSWORD_LENGTH} 位`);
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    throw new Error(`新密码长度不能超过 ${MAX_PASSWORD_LENGTH} 位`);
  }

  const user = await db.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true, email: true, nickname: true },
  });
  if (!user) {
    throw new Error(`未找到邮箱为 ${normalizedEmail} 的家长账号`);
  }

  const passwordHash = await argon2.hash(password, ARGON2_OPTIONS);

  const revokedSessions = await db.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });
    const deleted = await tx.session.deleteMany({
      where: { userId: user.id },
    });
    return deleted.count;
  });

  return {
    userId: user.id,
    email: user.email,
    nickname: user.nickname,
    revokedSessions,
  };
}

async function main() {
  const { email, password } = parseResetArgs();
  const db = new PrismaClient();
  try {
    const result = await resetParentPassword(db, { email, password });
    console.log(
      `密码已重置：${result.email}（用户 ${result.userId}），已清理 ${result.revokedSessions} 条旧会话。`,
    );
  } finally {
    await db.$disconnect();
  }
}

const isMain =
  process.argv[1] &&
  fileURLToPath(import.meta.url) === fileURLToPath(new URL(`file://${process.argv[1]}`));

if (isMain) {
  main().catch((error) => {
    console.error('[reset-parent-password]', error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
