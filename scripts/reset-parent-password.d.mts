import type { PrismaClient } from '@prisma/client';

export const ARGON2_OPTIONS: {
  type: number;
  memoryCost: number;
  timeCost: number;
  parallelism: number;
};

export const MIN_PASSWORD_LENGTH: number;
export const MAX_PASSWORD_LENGTH: number;

export function parseResetArgs(
  argv?: string[],
  env?: Record<string, string | undefined>,
): { email: string; password: string };

export function resetParentPassword(
  db: PrismaClient,
  input: { email: string; password: string },
): Promise<{
  userId: string;
  email: string;
  nickname: string;
  revokedSessions: number;
}>;
