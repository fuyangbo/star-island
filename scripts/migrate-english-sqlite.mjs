#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { existsSync, realpathSync } from 'node:fs';
import { resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { PrismaClient } from '@prisma/client';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function toUuid(raw) {
  if (UUID_RE.test(raw)) return raw.toLowerCase();
  const hex = createHash('sha256')
    .update(`english-sqlite:${raw}`)
    .digest('hex');
  const bytes = Buffer.from(hex.slice(0, 32), 'hex');
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const h = bytes.toString('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}

export function toValidDate(ms, label) {
  if (
    ms === null ||
    ms === undefined ||
    typeof ms === 'boolean' ||
    (typeof ms === 'string' && ms.trim() === '') ||
    (typeof ms !== 'number' && typeof ms !== 'bigint' && typeof ms !== 'string')
  ) {
    throw new Error(
      `Invalid millisecond timestamp for ${label}: ${String(ms)}`,
    );
  }
  const num = Number(ms);
  if (!Number.isFinite(num)) {
    throw new Error(
      `Invalid millisecond timestamp for ${label}: ${String(ms)}`,
    );
  }
  const date = new Date(num);
  if (Number.isNaN(date.getTime())) {
    throw new Error(
      `Invalid millisecond timestamp for ${label}: ${String(ms)}`,
    );
  }
  return date;
}

function parseJsonField(raw, label) {
  if (typeof raw !== 'string') {
    throw new Error(`Expected JSON string for ${label}`);
  }
  try {
    return JSON.parse(raw);
  } catch (error) {
    throw new Error(
      `Invalid JSON in ${label}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

function readSourceData(sqlitePath, sourceChildId) {
  if (!sqlitePath) {
    throw new Error('Missing required option --sqlite <path>');
  }
  const absPath = resolve(sqlitePath);
  if (!existsSync(absPath)) {
    throw new Error(`SQLite database not found: ${absPath}`);
  }

  const sqlite = new DatabaseSync(absPath, { readOnly: true });
  try {
    let childRow;
    if (sourceChildId) {
      childRow = sqlite
        .prepare(
          'SELECT id, family_id, name, profile, tasks, created_at FROM children WHERE id = ?',
        )
        .get(sourceChildId);
      if (!childRow) {
        throw new Error(
          `Source child not found in SQLite for --source-child-id=${sourceChildId}`,
        );
      }
    } else {
      const childRows = sqlite
        .prepare(
          'SELECT id, family_id, name, profile, tasks, created_at FROM children ORDER BY created_at ASC, id ASC',
        )
        .all();
      if (childRows.length !== 1) {
        throw new Error(
          `SQLite children table must contain exactly 1 child when --source-child-id is omitted; found ${childRows.length}`,
        );
      }
      childRow = childRows[0];
    }

    const srcChildId = String(childRow.id);
    const srcFamilyId = String(childRow.family_id);
    const srcChildName = String(childRow.name).trim();
    if (!srcChildName) {
      throw new Error(`Source child ${srcChildId} has an empty name`);
    }

    const sourceProfile = parseJsonField(
      childRow.profile,
      `children(${srcChildId}).profile`,
    );
    const sourceTasks = parseJsonField(
      childRow.tasks,
      `children(${srcChildId}).tasks`,
    );
    if (!isPlainObject(sourceProfile) || !Array.isArray(sourceTasks)) {
      throw new Error(
        `Source child ${srcChildId} has invalid profile/tasks JSON structure`,
      );
    }

    const parentRow = sqlite
      .prepare(
        `SELECT u.nickname AS nickname
         FROM members m
         JOIN users u ON u.id = m.user_id
         WHERE m.family_id = ?
         ORDER BY CASE WHEN m.role = 'owner' THEN 0 ELSE 1 END, u.created_at ASC
         LIMIT 1`,
      )
      .get(srcFamilyId);
    const sourceParentNickname =
      typeof parentRow?.nickname === 'string' ? parentRow.nickname.trim() : '';

    const completions = sqlite
      .prepare(
        'SELECT family_id, child_id, date, kind, expressions, source, created_at FROM completions WHERE child_id = ? AND family_id = ? ORDER BY date ASC, kind ASC',
      )
      .all(srcChildId, srcFamilyId);

    const lessonCompletions = sqlite
      .prepare(
        'SELECT family_id, child_id, date, lesson_id, kind, created_at FROM lesson_completions WHERE child_id = ? AND family_id = ? ORDER BY date ASC, lesson_id ASC, kind ASC',
      )
      .all(srcChildId, srcFamilyId);

    const gameCompletions = sqlite
      .prepare(
        'SELECT family_id, child_id, date, game_id, book_id, level, created_at FROM game_completions WHERE child_id = ? AND family_id = ? ORDER BY date ASC, game_id ASC',
      )
      .all(srcChildId, srcFamilyId);

    const quizAttempts = sqlite
      .prepare(
        'SELECT id, family_id, child_id, lesson_id, created_at, submitted_at, version, questions, choices, score, request_key FROM quiz_attempts WHERE child_id = ? AND family_id = ? ORDER BY created_at ASC, id ASC',
      )
      .all(srcChildId, srcFamilyId);

    const questionReviews = sqlite
      .prepare(
        'SELECT child_id, family_id, question_key, source_attempt, stage, due_at, reviewed_at, version FROM question_reviews WHERE child_id = ? AND family_id = ? ORDER BY question_key ASC',
      )
      .all(srcChildId, srcFamilyId);

    const auditEvents = sqlite
      .prepare(
        'SELECT id, family_id, actor_id, action, target_id, created_at FROM audit_events WHERE family_id = ? ORDER BY id ASC',
      )
      .all(srcFamilyId);

    return {
      sourceChildId: srcChildId,
      sourceFamilyId: srcFamilyId,
      sourceChildName: srcChildName,
      sourceProfile,
      sourceTasks,
      sourceParentNickname,
      completions,
      lessonCompletions,
      gameCompletions,
      quizAttempts,
      questionReviews,
      auditEvents,
    };
  } finally {
    sqlite.close();
  }
}

function formatSummaryTable(rows) {
  const header = 'Table                       | Source | Target | Status';
  const divider = '----------------------------+--------+--------+-------';
  const lines = rows.map((r) => {
    const status = r.sourceCount === r.targetCount ? 'OK' : 'MISMATCH';
    return `${r.table.padEnd(27)} | ${String(r.sourceCount).padStart(6)} | ${String(r.targetCount).padStart(6)} | ${status}`;
  });
  return [header, divider, ...lines].join('\n');
}

/**
 * Idempotently migrate one child's English SQLite records and profile into unified PostgreSQL.
 */
export async function migrateEnglishSqlite(options) {
  const {
    sqlitePath,
    sourceChildId,
    targetChildId,
    overwriteProfile = false,
    databaseUrl = process.env.DATABASE_URL,
  } = options;

  if (!databaseUrl) {
    throw new Error(
      'Missing DATABASE_URL (pass --database-url or set DATABASE_URL env var)',
    );
  }
  if (targetChildId && !UUID_RE.test(targetChildId)) {
    throw new Error(`Invalid --target-child-id UUID: ${targetChildId}`);
  }

  const source = readSourceData(sqlitePath, sourceChildId);
  const prisma = new PrismaClient({ datasourceUrl: databaseUrl });

  try {
    const summary = await prisma.$transaction(
      async (tx) => {
        let targetChildren;
        if (targetChildId) {
          targetChildren = await tx.$queryRaw`
            SELECT id::text AS id, family_id::text AS family_id, nickname, english_profile, english_tasks
            FROM children
            WHERE id = ${targetChildId}::uuid
            FOR UPDATE
          `;
          if (targetChildren.length !== 1) {
            throw new Error(
              `Target child not found in PostgreSQL for --target-child-id=${targetChildId}`,
            );
          }
        } else {
          targetChildren = await tx.$queryRaw`
            SELECT id::text AS id, family_id::text AS family_id, nickname, english_profile, english_tasks
            FROM children
            WHERE nickname = ${source.sourceChildName}
            FOR UPDATE
          `;
          if (targetChildren.length !== 1) {
            throw new Error(
              `PostgreSQL children table must contain exactly 1 child with nickname "${source.sourceChildName}" when --target-child-id is omitted; found ${targetChildren.length}`,
            );
          }
        }

        const targetChild = targetChildren[0];
        const resolvedTargetChildId = targetChild.id;
        const resolvedTargetFamilyId = targetChild.family_id;

        const familyOwners = await tx.$queryRaw`
          SELECT f.id::text AS family_id, u.id::text AS owner_id, u.nickname AS owner_nickname
          FROM families f
          JOIN family_members fm ON fm.family_id = f.id AND fm.role = 'owner'
          JOIN users u ON u.id = fm.user_id
          WHERE f.id = ${resolvedTargetFamilyId}::uuid
          FOR UPDATE OF u
        `;
        if (familyOwners.length !== 1) {
          throw new Error(
            `Target family (${resolvedTargetFamilyId}) or its owner user does not exist in PostgreSQL`,
          );
        }
        const owner = familyOwners[0];
        const resolvedOwnerId = owner.owner_id;

        const targetProfileEmpty =
          !isPlainObject(targetChild.english_profile) ||
          Object.keys(targetChild.english_profile).length === 0;
        const targetTasksEmpty =
          !Array.isArray(targetChild.english_tasks) ||
          targetChild.english_tasks.length === 0;

        if (overwriteProfile || targetProfileEmpty) {
          await tx.$executeRaw`
            UPDATE children
            SET english_profile = ${JSON.stringify(source.sourceProfile)}::jsonb,
                updated_at = now()
            WHERE id = ${resolvedTargetChildId}::uuid
          `;
        }
        if (overwriteProfile || targetTasksEmpty) {
          await tx.$executeRaw`
            UPDATE children
            SET english_tasks = ${JSON.stringify(source.sourceTasks)}::jsonb,
                updated_at = now()
            WHERE id = ${resolvedTargetChildId}::uuid
          `;
        }

        if (
          owner.owner_nickname === '家长' &&
          source.sourceParentNickname.length > 0
        ) {
          await tx.$executeRaw`
            UPDATE users
            SET nickname = ${source.sourceParentNickname},
                updated_at = now()
            WHERE id = ${resolvedOwnerId}::uuid
          `;
        }

        for (const row of source.completions) {
          const createdAt = toValidDate(
            row.created_at,
            'completions.created_at',
          );
          await tx.$executeRaw`
            INSERT INTO english_completions (family_id, child_id, date, kind, expressions, source, created_at)
            VALUES (
              ${resolvedTargetFamilyId}::uuid,
              ${resolvedTargetChildId}::uuid,
              ${String(row.date)},
              ${String(row.kind)},
              ${String(row.expressions ?? '')},
              ${String(row.source ?? 'learning')},
              ${createdAt}
            )
            ON CONFLICT DO NOTHING
          `;
        }

        for (const row of source.lessonCompletions) {
          const createdAt = toValidDate(
            row.created_at,
            'lesson_completions.created_at',
          );
          await tx.$executeRaw`
            INSERT INTO english_lesson_completions (family_id, child_id, date, lesson_id, kind, created_at)
            VALUES (
              ${resolvedTargetFamilyId}::uuid,
              ${resolvedTargetChildId}::uuid,
              ${String(row.date)},
              ${String(row.lesson_id)},
              ${String(row.kind)},
              ${createdAt}
            )
            ON CONFLICT DO NOTHING
          `;
        }

        for (const row of source.gameCompletions) {
          const createdAt = toValidDate(
            row.created_at,
            'game_completions.created_at',
          );
          await tx.$executeRaw`
            INSERT INTO english_game_completions (family_id, child_id, date, game_id, book_id, level, created_at)
            VALUES (
              ${resolvedTargetFamilyId}::uuid,
              ${resolvedTargetChildId}::uuid,
              ${String(row.date)},
              ${String(row.game_id)},
              ${String(row.book_id)},
              ${String(row.level)},
              ${createdAt}
            )
            ON CONFLICT DO NOTHING
          `;
        }

        const attemptIdMap = new Map();
        for (const row of source.quizAttempts) {
          const rawAttemptId = String(row.id);
          const mappedAttemptId = toUuid(rawAttemptId);
          attemptIdMap.set(rawAttemptId, mappedAttemptId);

          const createdAt = toValidDate(
            row.created_at,
            `quiz_attempts(${rawAttemptId}).created_at`,
          );
          const submittedAt =
            row.submitted_at === null || row.submitted_at === undefined
              ? null
              : toValidDate(
                  row.submitted_at,
                  `quiz_attempts(${rawAttemptId}).submitted_at`,
                );
          const questions = parseJsonField(
            row.questions,
            `quiz_attempts(${rawAttemptId}).questions`,
          );
          const choices = parseJsonField(
            row.choices ?? '{}',
            `quiz_attempts(${rawAttemptId}).choices`,
          );
          const score =
            row.score === null || row.score === undefined
              ? null
              : Number(row.score);
          const version = Number(row.version ?? 0);

          await tx.$executeRaw`
            INSERT INTO english_quiz_attempts (
              id, family_id, child_id, lesson_id, created_at, submitted_at, version, questions, choices, score, request_key
            )
            VALUES (
              ${mappedAttemptId}::uuid,
              ${resolvedTargetFamilyId}::uuid,
              ${resolvedTargetChildId}::uuid,
              ${String(row.lesson_id)},
              ${createdAt},
              ${submittedAt},
              ${version}::int,
              ${JSON.stringify(questions)}::jsonb,
              ${JSON.stringify(choices)}::jsonb,
              ${score}::int,
              ${row.request_key === null || row.request_key === undefined ? null : String(row.request_key)}
            )
            ON CONFLICT DO NOTHING
          `;
        }

        for (const row of source.questionReviews) {
          const rawSourceAttempt = String(row.source_attempt);
          const mappedSourceAttempt =
            attemptIdMap.get(rawSourceAttempt) ?? toUuid(rawSourceAttempt);
          const dueAt = toValidDate(row.due_at, 'question_reviews.due_at');
          const reviewedAt = toValidDate(
            row.reviewed_at,
            'question_reviews.reviewed_at',
          );
          await tx.$executeRaw`
            INSERT INTO english_question_reviews (
              family_id, child_id, question_key, source_attempt, stage, due_at, reviewed_at, version
            )
            VALUES (
              ${resolvedTargetFamilyId}::uuid,
              ${resolvedTargetChildId}::uuid,
              ${String(row.question_key)},
              ${mappedSourceAttempt}::uuid,
              ${Number(row.stage)}::int,
              ${dueAt},
              ${reviewedAt},
              ${Number(row.version ?? 0)}::int
            )
            ON CONFLICT DO NOTHING
          `;
        }

        const auditGroups = new Map();
        for (const row of source.auditEvents) {
          const action = String(row.action);
          const mappedTargetId =
            row.target_id === null || row.target_id === undefined
              ? null
              : String(row.target_id) === source.sourceChildId
                ? resolvedTargetChildId
                : String(row.target_id);
          const createdAt = toValidDate(
            row.created_at,
            `audit_events(${String(row.id)}).created_at`,
          );
          const sig = JSON.stringify([
            action,
            mappedTargetId,
            createdAt.getTime(),
          ]);
          const existing = auditGroups.get(sig);
          if (existing) {
            existing.expectedCount += 1;
          } else {
            auditGroups.set(sig, {
              action,
              targetId: mappedTargetId,
              createdAt,
              expectedCount: 1,
            });
          }
        }

        for (const group of auditGroups.values()) {
          if (group.expectedCount === 1) {
            await tx.$executeRaw`
              INSERT INTO english_audit_events (family_id, actor_id, action, target_id, created_at)
              SELECT
                ${resolvedTargetFamilyId}::uuid,
                ${resolvedOwnerId}::uuid,
                ${group.action},
                ${group.targetId}::text,
                ${group.createdAt}
              WHERE NOT EXISTS (
                SELECT 1
                FROM english_audit_events
                WHERE family_id = ${resolvedTargetFamilyId}::uuid
                  AND actor_id = ${resolvedOwnerId}::uuid
                  AND action = ${group.action}
                  AND target_id IS NOT DISTINCT FROM ${group.targetId}::text
                  AND created_at = ${group.createdAt}
              )
            `;
          } else {
            for (let i = 0; i < group.expectedCount; i++) {
              await tx.$executeRaw`
                INSERT INTO english_audit_events (family_id, actor_id, action, target_id, created_at)
                SELECT
                  ${resolvedTargetFamilyId}::uuid,
                  ${resolvedOwnerId}::uuid,
                  ${group.action},
                  ${group.targetId}::text,
                  ${group.createdAt}
                WHERE (
                  SELECT count(*)::int
                  FROM english_audit_events
                  WHERE family_id = ${resolvedTargetFamilyId}::uuid
                    AND actor_id = ${resolvedOwnerId}::uuid
                    AND action = ${group.action}
                    AND target_id IS NOT DISTINCT FROM ${group.targetId}::text
                    AND created_at = ${group.createdAt}
                ) < ${group.expectedCount}::int
              `;
            }
          }
        }

        const [
          pgCompletionsCount,
          pgLessonCount,
          pgGameCount,
          pgQuizCount,
          pgReviewCount,
          pgAuditCount,
        ] = await Promise.all([
          tx.$queryRaw`SELECT count(*)::int AS cnt FROM english_completions WHERE child_id = ${resolvedTargetChildId}::uuid AND family_id = ${resolvedTargetFamilyId}::uuid`,
          tx.$queryRaw`SELECT count(*)::int AS cnt FROM english_lesson_completions WHERE child_id = ${resolvedTargetChildId}::uuid AND family_id = ${resolvedTargetFamilyId}::uuid`,
          tx.$queryRaw`SELECT count(*)::int AS cnt FROM english_game_completions WHERE child_id = ${resolvedTargetChildId}::uuid AND family_id = ${resolvedTargetFamilyId}::uuid`,
          tx.$queryRaw`SELECT count(*)::int AS cnt FROM english_quiz_attempts WHERE child_id = ${resolvedTargetChildId}::uuid AND family_id = ${resolvedTargetFamilyId}::uuid`,
          tx.$queryRaw`SELECT count(*)::int AS cnt FROM english_question_reviews WHERE child_id = ${resolvedTargetChildId}::uuid AND family_id = ${resolvedTargetFamilyId}::uuid`,
          tx.$queryRaw`SELECT count(*)::int AS cnt FROM english_audit_events WHERE family_id = ${resolvedTargetFamilyId}::uuid`,
        ]);

        const counts = [
          {
            table: 'english_completions',
            sourceCount: source.completions.length,
            targetCount: pgCompletionsCount[0]?.cnt ?? 0,
          },
          {
            table: 'english_lesson_completions',
            sourceCount: source.lessonCompletions.length,
            targetCount: pgLessonCount[0]?.cnt ?? 0,
          },
          {
            table: 'english_game_completions',
            sourceCount: source.gameCompletions.length,
            targetCount: pgGameCount[0]?.cnt ?? 0,
          },
          {
            table: 'english_quiz_attempts',
            sourceCount: source.quizAttempts.length,
            targetCount: pgQuizCount[0]?.cnt ?? 0,
          },
          {
            table: 'english_question_reviews',
            sourceCount: source.questionReviews.length,
            targetCount: pgReviewCount[0]?.cnt ?? 0,
          },
          {
            table: 'english_audit_events',
            sourceCount: source.auditEvents.length,
            targetCount: pgAuditCount[0]?.cnt ?? 0,
          },
        ];

        const summaryTable = formatSummaryTable(counts);
        const mismatches = counts.filter(
          (c) => c.targetCount !== c.sourceCount,
        );
        if (mismatches.length > 0) {
          throw new Error(
            `Row count verification failed; rolling back transaction:\n${summaryTable}`,
          );
        }

        return {
          sourceChildId: source.sourceChildId,
          targetChildId: resolvedTargetChildId,
          targetFamilyId: resolvedTargetFamilyId,
          counts,
          summaryTable,
        };
      },
      { timeout: 30000, maxWait: 10000 },
    );

    return summary;
  } finally {
    await prisma.$disconnect();
  }
}

function printUsage() {
  console.log(
    `Usage: node scripts/migrate-english-sqlite.mjs --sqlite <path> [--source-child-id <id>] [--target-child-id <id>] [--overwrite-profile] [--database-url <url>]`,
  );
}

async function runCli() {
  const { values } = parseArgs({
    options: {
      sqlite: { type: 'string' },
      'source-child-id': { type: 'string' },
      'target-child-id': { type: 'string' },
      'overwrite-profile': { type: 'boolean', default: false },
      'database-url': { type: 'string' },
      help: { type: 'boolean', short: 'h', default: false },
    },
    strict: true,
    allowPositionals: false,
  });

  if (values.help) {
    printUsage();
    return;
  }

  const result = await migrateEnglishSqlite({
    sqlitePath: values.sqlite,
    sourceChildId: values['source-child-id'],
    targetChildId: values['target-child-id'],
    overwriteProfile: Boolean(values['overwrite-profile']),
    databaseUrl: values['database-url'] ?? process.env.DATABASE_URL,
  });

  console.log(
    `Migrated English SQLite child ${result.sourceChildId} -> PG child ${result.targetChildId} (family ${result.targetFamilyId})`,
  );
  console.log(result.summaryTable);
}

const isEntrypoint =
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href;

if (isEntrypoint) {
  runCli().catch((error) => {
    console.error(
      `[migrate-english-sqlite] ${error instanceof Error ? error.message : String(error)}`,
    );
    process.exitCode = 1;
  });
}
