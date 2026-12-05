import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';
import { beforeAll, afterAll, describe, it, expect } from 'vitest';
let db: PGlite;
let owner: string;
let question: string;
let page: string;
let paper: string;
beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    await readFile(
      new URL(
        '../prisma/migrations/202610160001_initial/migration.sql',
        import.meta.url,
      ),
      'utf8',
    ),
  );
  const user = await db.query<{ id: string }>(
    "INSERT INTO users(email,password_hash) VALUES('parent@test.local','hash') RETURNING id",
  );
  owner = user.rows[0]!.id;
  const child = await db.query<{ id: string }>(
    "INSERT INTO children(parent_id,nickname,grade) VALUES($1,'小岛',4) RETURNING id",
    [owner],
  );
  paper = (
    await db.query<{ id: string }>(
      "INSERT INTO papers(child_id,title) VALUES($1,'混合卷') RETURNING id",
      [child.rows[0]!.id],
    )
  ).rows[0]!.id;
  page = (
    await db.query<{ id: string }>(
      "INSERT INTO paper_pages(paper_id,page_no,original_file_path,checksum_sha256) VALUES($1,1,'private/page.jpg',repeat('a',64)) RETURNING id",
      [paper],
    )
  ).rows[0]!.id;
  question = (
    await db.query<{ id: string }>(
      "INSERT INTO questions(paper_id,page_id,question_no,question_key,bounding_box) VALUES($1,$2,'1','p1-q1','[0,0,1,1]') RETURNING id",
      [paper, page],
    )
  ).rows[0]!.id;
});
afterAll(async () => {
  await db.close();
});
describe('actual PostgreSQL SQL via embedded PGlite', () => {
  it('migrates all reference tables plus sessions', async () => {
    const tables = await db.query(
      "SELECT tablename FROM pg_tables WHERE schemaname='public'",
    );
    expect(tables.rows).toHaveLength(14);
  });
  it('defaults AI uncertainty and prevents AI-only formal entry', async () => {
    const result = await db.query<{
      ai_judgment: string;
      review_decision: string;
      printable_status: string;
    }>('SELECT * FROM questions WHERE id=$1', [question]);
    expect(result.rows[0]).toMatchObject({
      ai_judgment: 'uncertain',
      review_decision: 'pending',
      printable_status: 'blocked',
    });
    await db.query("UPDATE questions SET ai_judgment='incorrect' WHERE id=$1", [
      question,
    ]);
    await expect(
      db.query('INSERT INTO mistakes(question_id) VALUES($1)', [question]),
    ).rejects.toThrow('Only parent-confirmed');
  });
  it('requires authenticated parent context, correct owner and complete confirmation', async () => {
    await expect(
      db.query(
        "UPDATE questions SET review_decision='confirmed_wrong',confirmed_by=$1,confirmed_at=now() WHERE id=$2",
        [owner, question],
      ),
    ).rejects.toThrow('Parent authentication');
    await db.query("SELECT set_config('app.parent_id',$1,false)", [owner]);
    await expect(
      db.query(
        "UPDATE questions SET review_decision='confirmed_wrong' WHERE id=$1",
        [question],
      ),
    ).rejects.toThrow();
    await expect(
      db.query(
        "UPDATE questions SET review_decision='confirmed_wrong',confirmed_by=gen_random_uuid(),confirmed_at=now() WHERE id=$1",
        [question],
      ),
    ).rejects.toThrow('paper parent');
  });
  it('accepts a parent-confirmed mistake once, blocks duplicates and AI override', async () => {
    await db.query("SELECT set_config('app.parent_id',$1,false)", [owner]);
    await db.query(
      "UPDATE questions SET review_decision='confirmed_wrong',confirmed_by=$1,confirmed_at=now() WHERE id=$2",
      [owner, question],
    );
    await db.query('INSERT INTO mistakes(question_id) VALUES($1)', [question]);
    await expect(
      db.query('INSERT INTO mistakes(question_id) VALUES($1)', [question]),
    ).rejects.toThrow();
    await db.query("SELECT set_config('app.parent_id','',false)");
    await db.query("UPDATE questions SET ai_judgment='correct' WHERE id=$1", [
      question,
    ]);
    await expect(
      db.query(
        "UPDATE questions SET review_decision='pending',confirmed_by=null,confirmed_at=null WHERE id=$1",
        [question],
      ),
    ).rejects.toThrow('Parent authentication');
    expect((await db.query('SELECT * FROM mistakes')).rows).toHaveLength(1);
  });
  it('rejects cross-paper question/page associations and invalid grades', async () => {
    await expect(
      db.query(
        "INSERT INTO children(parent_id,nickname,grade) VALUES($1,'x',10)",
        [owner],
      ),
    ).rejects.toThrow();
    await expect(
      db.query(
        "INSERT INTO questions(paper_id,page_id,question_no,question_key,bounding_box) VALUES(gen_random_uuid(),$1,'2','other','[]')",
        [page],
      ),
    ).rejects.toThrow('page must belong');
  });
});
