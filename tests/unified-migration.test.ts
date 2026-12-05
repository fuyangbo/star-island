import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';
import { describe, it, expect } from 'vitest';

const MIGRATIONS_DIR = new URL('../prisma/migrations/', import.meta.url);

async function readMigration(name: string): Promise<string> {
  return readFile(new URL(`${name}/migration.sql`, MIGRATIONS_DIR), 'utf8');
}

async function applyBaseMigrations(db: PGlite) {
  for (const name of [
    '202610160001_initial',
    '202610160002_manual_papers',
    '202610160003_complete_workflow',
  ]) {
    await db.exec(await readMigration(name));
  }
}

async function applyAllMigrations(db: PGlite) {
  await applyBaseMigrations(db);
  await db.exec(await readMigration('202612040001_unified_backend_sso'));
}

describe('202612040001_unified_backend_sso migration', () => {
  it('test_backfills_existing_users_and_children_into_default_family', async () => {
    const db = new PGlite();
    try {
      await applyBaseMigrations(db);

      const dad = (
        await db.query<{ id: string }>(
          "INSERT INTO users(email, password_hash) VALUES('dad@test.local', 'hash-1') RETURNING id",
        )
      ).rows[0]!;
      const solo = (
        await db.query<{ id: string }>(
          "INSERT INTO users(email, password_hash) VALUES('solo@test.local', 'hash-2') RETURNING id",
        )
      ).rows[0]!;

      const child = (
        await db.query<{ id: string }>(
          "INSERT INTO children(parent_id, nickname, grade) VALUES($1, '小米', 4) RETURNING id",
          [dad.id],
        )
      ).rows[0]!;

      await db.query(
        "INSERT INTO sessions(user_id, token_hash, expires_at) VALUES($1, repeat('b', 64), now() + interval '1 day')",
        [dad.id],
      );

      await db.exec(await readMigration('202612040001_unified_backend_sso'));

      const dadRow = (
        await db.query<{ nickname: string }>(
          'SELECT nickname FROM users WHERE id = $1',
          [dad.id],
        )
      ).rows[0]!;
      expect(dadRow.nickname).toBe('家长');

      const dadMembership = (
        await db.query<{ family_id: string; role: string; name: string }>(
          `SELECT fm.family_id, fm.role, f.name
           FROM family_members fm
           JOIN families f ON f.id = fm.family_id
           WHERE fm.user_id = $1`,
          [dad.id],
        )
      ).rows;
      expect(dadMembership).toHaveLength(1);
      expect(dadMembership[0]!.role).toBe('owner');
      expect(dadMembership[0]!.name).toBe('小米家');

      const soloMembership = (
        await db.query<{ family_id: string; role: string; name: string }>(
          `SELECT fm.family_id, fm.role, f.name
           FROM family_members fm
           JOIN families f ON f.id = fm.family_id
           WHERE fm.user_id = $1`,
          [solo.id],
        )
      ).rows;
      expect(soloMembership).toHaveLength(1);
      expect(soloMembership[0]!.role).toBe('owner');
      expect(soloMembership[0]!.name).toBe('我的家庭');

      const childRow = (
        await db.query<{
          family_id: string | null;
          english_profile: unknown;
          english_tasks: unknown;
        }>(
          'SELECT family_id, english_profile, english_tasks FROM children WHERE id = $1',
          [child.id],
        )
      ).rows[0]!;
      expect(childRow.family_id).toBe(dadMembership[0]!.family_id);
      expect(childRow.english_profile).toEqual({});
      expect(childRow.english_tasks).toEqual([]);

      const sessionCount = (
        await db.query<{ cnt: string }>(
          'SELECT count(*)::text AS cnt FROM sessions',
        )
      ).rows[0]!;
      expect(Number(sessionCount.cnt)).toBe(0);

      await expect(
        db.query(
          "INSERT INTO sessions(user_id, token_hash, expires_at) VALUES($1, repeat('c', 64), now() + interval '1 day')",
          [dad.id],
        ),
      ).rejects.toThrow();

      const tables = (
        await db.query<{ tablename: string }>(
          "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename",
        )
      ).rows.map((r) => r.tablename);
      expect(tables).toEqual(
        expect.arrayContaining([
          'families',
          'family_members',
          'family_invites',
          'english_completions',
          'english_lesson_completions',
          'english_game_completions',
          'english_quiz_attempts',
          'english_question_reviews',
          'english_audit_events',
          'portal_states',
        ]),
      );
      expect(tables).toHaveLength(24);
    } finally {
      await db.close();
    }
  });

  it('test_one_owner_per_family_constraint', async () => {
    const db = new PGlite();
    try {
      await applyAllMigrations(db);

      const dad = (
        await db.query<{ id: string }>(
          "INSERT INTO users(email, password_hash, nickname) VALUES('dad@test.local', 'hash-1', '爸爸') RETURNING id",
        )
      ).rows[0]!;
      const mom = (
        await db.query<{ id: string }>(
          "INSERT INTO users(email, password_hash, nickname) VALUES('mom@test.local', 'hash-2', '妈妈') RETURNING id",
        )
      ).rows[0]!;
      const family = (
        await db.query<{ id: string }>(
          "INSERT INTO families(name) VALUES('小米家') RETURNING id",
        )
      ).rows[0]!;

      await db.query(
        "INSERT INTO family_members(family_id, user_id, role) VALUES($1, $2, 'owner')",
        [family.id, dad.id],
      );

      await expect(
        db.query(
          "INSERT INTO family_members(family_id, user_id, role) VALUES($1, $2, 'owner')",
          [family.id, mom.id],
        ),
      ).rejects.toThrow();

      await db.query(
        "INSERT INTO family_members(family_id, user_id, role) VALUES($1, $2, 'parent')",
        [family.id, mom.id],
      );

      const members = (
        await db.query<{ user_id: string; role: string }>(
          'SELECT user_id, role FROM family_members WHERE family_id = $1 ORDER BY role',
          [family.id],
        )
      ).rows;
      expect(members).toEqual([
        { user_id: dad.id, role: 'owner' },
        { user_id: mom.id, role: 'parent' },
      ]);
    } finally {
      await db.close();
    }
  });

  it('test_family_parent_trigger_allows_invited_parent_and_blocks_outsider', async () => {
    const db = new PGlite();
    try {
      await applyAllMigrations(db);

      const dad = (
        await db.query<{ id: string }>(
          "INSERT INTO users(email, password_hash, nickname) VALUES('dad@test.local', 'hash-1', '爸爸') RETURNING id",
        )
      ).rows[0]!;
      const mom = (
        await db.query<{ id: string }>(
          "INSERT INTO users(email, password_hash, nickname) VALUES('mom@test.local', 'hash-2', '妈妈') RETURNING id",
        )
      ).rows[0]!;
      const outsider = (
        await db.query<{ id: string }>(
          "INSERT INTO users(email, password_hash, nickname) VALUES('stranger@test.local', 'hash-3', '路人') RETURNING id",
        )
      ).rows[0]!;

      const family = (
        await db.query<{ id: string }>(
          "INSERT INTO families(name) VALUES('小米家') RETURNING id",
        )
      ).rows[0]!;
      await db.query(
        "INSERT INTO family_members(family_id, user_id, role) VALUES($1, $2, 'owner'), ($1, $3, 'parent')",
        [family.id, dad.id, mom.id],
      );

      const outsiderFamily = (
        await db.query<{ id: string }>(
          "INSERT INTO families(name) VALUES('外人家') RETURNING id",
        )
      ).rows[0]!;
      await db.query(
        "INSERT INTO family_members(family_id, user_id, role) VALUES($1, $2, 'owner')",
        [outsiderFamily.id, outsider.id],
      );

      const child = (
        await db.query<{ id: string }>(
          "INSERT INTO children(parent_id, family_id, nickname, grade) VALUES($1, $2, '小米', 4) RETURNING id",
          [dad.id, family.id],
        )
      ).rows[0]!;
      const paper = (
        await db.query<{ id: string }>(
          "INSERT INTO papers(child_id, title) VALUES($1, '四上数学期中') RETURNING id",
          [child.id],
        )
      ).rows[0]!;
      const page = (
        await db.query<{ id: string }>(
          "INSERT INTO paper_pages(paper_id, page_no, original_file_path, checksum_sha256) VALUES($1, 1, 'private/p1.jpg', repeat('a', 64)) RETURNING id",
          [paper.id],
        )
      ).rows[0]!;
      const q1 = (
        await db.query<{ id: string }>(
          "INSERT INTO questions(paper_id, page_id, question_no, question_key, bounding_box) VALUES($1, $2, '1', 'p1-q1', '[0,0,1,1]') RETURNING id",
          [paper.id, page.id],
        )
      ).rows[0]!;
      const q2 = (
        await db.query<{ id: string }>(
          "INSERT INTO questions(paper_id, page_id, question_no, question_key, bounding_box) VALUES($1, $2, '2', 'p1-q2', '[0,0,1,1]') RETURNING id",
          [paper.id, page.id],
        )
      ).rows[0]!;

      // Unconfirmed question cannot enter mistakes
      await expect(
        db.query('INSERT INTO mistakes(question_id) VALUES($1)', [q1.id]),
      ).rejects.toThrow('Only parent-confirmed');

      // Invited parent mom confirms q1 and inserts mistake inside a transaction
      await db.exec('BEGIN');
      await db.query("SELECT set_config('app.parent_id', $1, true)", [mom.id]);
      await db.query(
        "UPDATE questions SET review_decision = 'confirmed_wrong', confirmed_by = $1, confirmed_at = now() WHERE id = $2",
        [mom.id, q1.id],
      );
      await db.query('INSERT INTO mistakes(question_id) VALUES($1)', [q1.id]);
      await db.exec('COMMIT');

      const confirmed = (
        await db.query<{ review_decision: string; confirmed_by: string }>(
          'SELECT review_decision, confirmed_by FROM questions WHERE id = $1',
          [q1.id],
        )
      ).rows[0]!;
      expect(confirmed).toEqual({
        review_decision: 'confirmed_wrong',
        confirmed_by: mom.id,
      });

      // Outsider setting app.parent_id = outsider.id cannot update q1 or q2
      await db.exec('BEGIN');
      await db.query("SELECT set_config('app.parent_id', $1, true)", [
        outsider.id,
      ]);
      await expect(
        db.query(
          "UPDATE questions SET review_decision = 'confirmed_correct', confirmed_by = $1, confirmed_at = now() WHERE id = $2",
          [outsider.id, q2.id],
        ),
      ).rejects.toThrow('Parent authentication context required');
      await db.exec('ROLLBACK');

      // Forged confirmed_by = outsider.id is blocked even when mom is authenticated
      await db.exec('BEGIN');
      await db.query("SELECT set_config('app.parent_id', $1, true)", [mom.id]);
      await expect(
        db.query(
          "UPDATE questions SET review_decision = 'confirmed_wrong', confirmed_by = $1, confirmed_at = now() WHERE id = $2",
          [outsider.id, q2.id],
        ),
      ).rejects.toThrow('Confirmation must belong to paper parent');
      await db.exec('ROLLBACK');

      // Cannot unconfirm q1 while formal mistake exists even as invited parent
      await db.exec('BEGIN');
      await db.query("SELECT set_config('app.parent_id', $1, true)", [mom.id]);
      await expect(
        db.query(
          "UPDATE questions SET review_decision = 'pending', confirmed_by = NULL, confirmed_at = NULL WHERE id = $1",
          [q1.id],
        ),
      ).rejects.toThrow('Remove formal mistake before changing decision');
      await db.exec('ROLLBACK');
    } finally {
      await db.close();
    }
  });
});
