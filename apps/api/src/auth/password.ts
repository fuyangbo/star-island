import argon2 from 'argon2';
import type { ImageStorage } from '../storage/images.js';

export const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
} as const;

/**
 * Hash a plaintext password with argon2id inside the ImageStorage exclusive slot.
 */
export async function hashPassword(
  storage: ImageStorage,
  password: string,
): Promise<string> {
  return storage.exclusive(() => argon2.hash(password, ARGON2_OPTIONS));
}

/**
 * Verify a password against an argon2id hash inside the ImageStorage exclusive slot.
 */
export async function verifyPassword(
  storage: ImageStorage,
  passwordHash: string,
  password: string,
): Promise<boolean> {
  return storage.exclusive(() => argon2.verify(passwordHash, password));
}

/**
 * Generate a dummy hash at startup to mitigate user-enumeration timing leaks.
 */
export async function dummyPasswordHash(secret: string): Promise<string> {
  return argon2.hash(secret, ARGON2_OPTIONS);
}
