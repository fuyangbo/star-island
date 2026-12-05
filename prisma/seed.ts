import { PrismaClient } from '@prisma/client';
import argon2 from 'argon2';
import { loginSchema } from '../packages/shared/src/index.js';
const input = loginSchema.parse({
  email: process.env.SEED_PARENT_EMAIL,
  password: process.env.SEED_PARENT_PASSWORD,
});
const db = new PrismaClient();
try {
  const exists = await db.user.findUnique({ where: { email: input.email } });
  if (exists) throw new Error('家长已存在；此命令不会覆盖密码');
  const passwordHash = await argon2.hash(input.password, {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });
  await db.user.create({ data: { email: input.email, passwordHash } });
  console.log('家长账号已创建');
} finally {
  await db.$disconnect();
}
