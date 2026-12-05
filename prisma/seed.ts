import { PrismaClient } from '@prisma/client';
import argon2 from 'argon2';
import { loginSchema } from '../packages/shared/src/index.js';

const input = loginSchema.parse({
  email: process.env.SEED_PARENT_EMAIL,
  password: process.env.SEED_PARENT_PASSWORD,
});
const seedNickname = process.env.SEED_PARENT_NICKNAME?.trim() || '家长';
const seedFamilyName = process.env.SEED_FAMILY_NAME?.trim() || '我的家庭';

const db = new PrismaClient();
try {
  await db.$transaction(async (tx) => {
    let user = await tx.user.findUnique({ where: { email: input.email } });
    let created = false;

    if (!user) {
      const passwordHash = await argon2.hash(input.password, {
        type: argon2.argon2id,
        memoryCost: 19456,
        timeCost: 2,
        parallelism: 1,
      });
      user = await tx.user.create({
        data: {
          email: input.email,
          passwordHash,
          nickname: seedNickname,
        },
      });
      created = true;
    } else if (!user.nickname.trim()) {
      user = await tx.user.update({
        where: { id: user.id },
        data: { nickname: seedNickname },
      });
    }

    const membership = await tx.familyMember.findFirst({
      where: { userId: user.id },
      orderBy: { createdAt: 'asc' },
    });

    if (!membership) {
      const firstChild = await tx.child.findFirst({
        where: { parentId: user.id },
        orderBy: { createdAt: 'asc' },
      });
      const family = await tx.family.create({
        data: {
          name: firstChild?.nickname?.trim()
            ? `${firstChild.nickname.trim()}家`
            : seedFamilyName,
        },
      });
      await tx.familyMember.create({
        data: {
          familyId: family.id,
          userId: user.id,
          role: 'owner',
        },
      });
    }

    console.log(
      created
        ? '家长账号与默认家庭已创建'
        : '家长账号已存在（未覆盖密码），默认家庭已确认',
    );
  });
} finally {
  await db.$disconnect();
}
