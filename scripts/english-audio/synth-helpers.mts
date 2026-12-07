import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { OriginalReader } from '../../apps/api/src/english/readers.ts';

export interface ReaderCliOptions {
  force: boolean;
  readers: OriginalReader[];
}

/**
 * Parse `--force`, `--only=<ids>`, `--only <id>`, and positional reader IDs
 * so audio generation scripts remain safe and idempotent on existing assets.
 */
export function parseReaderCliArgs(
  argv: string[],
  allReaders: readonly OriginalReader[],
): ReaderCliOptions {
  let force = false;
  const requestedIds: string[] = [];

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg === '--force') {
      force = true;
    } else if (arg.startsWith('--only=')) {
      const value = arg.slice('--only='.length);
      for (const id of value.split(',')) {
        if (id.trim()) requestedIds.push(id.trim());
      }
    } else if (arg === '--only') {
      const next = argv[i + 1];
      if (!next || next.startsWith('-')) {
        throw new Error('Missing reader ID after --only');
      }
      for (const id of next.split(',')) {
        if (id.trim()) requestedIds.push(id.trim());
      }
      i++;
    } else if (arg.startsWith('-')) {
      throw new Error(`Unknown option: ${arg}`);
    } else {
      requestedIds.push(arg);
    }
  }

  if (requestedIds.length === 0) {
    return { force, readers: [...allReaders] };
  }

  const byId = new Map(allReaders.map((reader) => [reader.id, reader]));
  const selected = new Set<string>();
  for (const id of requestedIds) {
    if (!byId.has(id)) {
      throw new Error(`Unknown reader ID: ${id}`);
    }
    selected.add(id);
  }

  return {
    force,
    readers: allReaders.filter((reader) => selected.has(reader.id)),
  };
}

/**
 * Compile `narrate-with-markers.swift` into a temporary working directory,
 * run the synthesis callback, and remove temporary files afterwards.
 */
export function withNarratorBinary<T>(
  prefix: string,
  run: (ctx: { tempDir: string; binary: string }) => T,
): T {
  const tempDir = mkdtempSync(join(tmpdir(), prefix));
  try {
    const binary = join(tempDir, 'narrate');
    const swiftSource = fileURLToPath(
      new URL('./narrate-with-markers.swift', import.meta.url),
    );
    execFileSync('/usr/bin/swiftc', [
      '-swift-version',
      '5',
      '-module-cache-path',
      join(tempDir, 'swift-cache'),
      swiftSource,
      '-o',
      binary,
    ]);
    return run({ tempDir, binary });
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }
}

/**
 * Transcode synthesized CAF speech audio into AAC M4A format matching existing assets.
 */
export function convertCafToM4a(cafPath: string, m4aPath: string): void {
  execFileSync('/usr/bin/afconvert', [
    '-f',
    'm4af',
    '-d',
    'aac@44100',
    '-b',
    '64000',
    cafPath,
    m4aPath,
  ]);
}
