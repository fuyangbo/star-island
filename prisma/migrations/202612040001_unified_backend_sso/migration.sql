-- 统一后端、家庭协作与全科云同步增量迁移（基于 202610160001–202610160003）

-- 1. 家长昵称字段（存量家长默认回填为 '家长'）
ALTER TABLE users ADD COLUMN nickname TEXT NOT NULL DEFAULT '家长';

-- 2. 家庭与成员模型
CREATE TABLE families (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE family_members (
  family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('owner', 'parent')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (family_id, user_id)
);
CREATE UNIQUE INDEX one_owner_per_family ON family_members(family_id) WHERE role = 'owner';
CREATE INDEX idx_family_members_user ON family_members(user_id);

CREATE TABLE family_invites (
  token_hash CHAR(64) PRIMARY KEY,
  family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  creator_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_family_invites_family ON family_invites(family_id);

-- 3. 孩子档案升级与存量家庭无损回填
ALTER TABLE children ADD COLUMN family_id UUID REFERENCES families(id) ON DELETE CASCADE;
ALTER TABLE children ADD COLUMN english_profile JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE children ADD COLUMN english_tasks JSONB NOT NULL DEFAULT '[]'::jsonb;

DO $$
DECLARE
  u RECORD;
  first_child_name TEXT;
  fam_id UUID;
BEGIN
  FOR u IN SELECT id FROM users ORDER BY created_at ASC, id ASC LOOP
    SELECT nickname INTO first_child_name
    FROM children
    WHERE parent_id = u.id
    ORDER BY created_at ASC, id ASC
    LIMIT 1;

    INSERT INTO families (name)
    VALUES (
      CASE
        WHEN NULLIF(BTRIM(first_child_name), '') IS NOT NULL
          THEN BTRIM(first_child_name) || '家'
        ELSE '我的家庭'
      END
    )
    RETURNING id INTO fam_id;

    INSERT INTO family_members (family_id, user_id, role)
    VALUES (fam_id, u.id, 'owner');

    UPDATE children
    SET family_id = fam_id
    WHERE parent_id = u.id AND family_id IS NULL;
  END LOOP;
END $$;

ALTER TABLE children ALTER COLUMN family_id SET NOT NULL;
CREATE INDEX idx_children_family ON children(family_id);

-- 4. 会话表增加 CSRF 令牌（清空旧会话以配合统一 Cookie 切换）
ALTER TABLE sessions ADD COLUMN csrf_token CHAR(64);
DELETE FROM sessions;
ALTER TABLE sessions ALTER COLUMN csrf_token SET NOT NULL;

-- 5. 英语业务表（6 张）
CREATE TABLE english_completions (
  family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  child_id UUID NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('listen', 'read', 'speak', 'words')),
  expressions TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'learning',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (child_id, date, kind)
);

CREATE TABLE english_lesson_completions (
  family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  child_id UUID NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  lesson_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('listen', 'read', 'speak', 'words')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (child_id, date, lesson_id, kind)
);

CREATE TABLE english_game_completions (
  family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  child_id UUID NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  game_id TEXT NOT NULL CHECK (game_id IN ('listen-word', 'sentence', 'story-order', 'word-garden')),
  book_id TEXT NOT NULL,
  level TEXT NOT NULL CHECK (level IN ('easy', 'challenge')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (child_id, date, game_id)
);

CREATE TABLE english_quiz_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  child_id UUID NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  lesson_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  submitted_at TIMESTAMPTZ,
  version INT NOT NULL DEFAULT 0,
  questions JSONB NOT NULL,
  choices JSONB NOT NULL DEFAULT '{}'::jsonb,
  score INT,
  request_key TEXT,
  UNIQUE (child_id, request_key)
);
CREATE INDEX idx_english_quiz_attempts_child_lesson_created
  ON english_quiz_attempts(child_id, lesson_id, created_at);

CREATE TABLE english_question_reviews (
  family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  child_id UUID NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  question_key TEXT NOT NULL,
  source_attempt UUID NOT NULL,
  stage INT NOT NULL,
  due_at TIMESTAMPTZ NOT NULL,
  reviewed_at TIMESTAMPTZ NOT NULL,
  version INT NOT NULL DEFAULT 0,
  PRIMARY KEY (child_id, question_key)
);

CREATE TABLE english_audit_events (
  id BIGSERIAL PRIMARY KEY,
  family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  actor_id UUID NOT NULL,
  action TEXT NOT NULL,
  target_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_english_audit_events_family_created
  ON english_audit_events(family_id, created_at DESC);

-- 6. 主学习机全科云同步表
CREATE TABLE portal_states (
  child_id UUID PRIMARY KEY REFERENCES children(id) ON DELETE CASCADE,
  current_grade SMALLINT NOT NULL DEFAULT 4 CHECK (current_grade BETWEEN 4 AND 6),
  total_stars INT NOT NULL DEFAULT 0 CHECK (total_stars >= 0),
  teacher_rounds_completed INT NOT NULL DEFAULT 0 CHECK (teacher_rounds_completed >= 0),
  completed_levels JSONB NOT NULL DEFAULT '{}'::jsonb,
  chinese_state JSONB NOT NULL DEFAULT '{}'::jsonb,
  daily_play_dates TEXT[] NOT NULL DEFAULT '{}',
  preferences JSONB NOT NULL DEFAULT '{}'::jsonb,
  revision INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. 升级 PostgreSQL 错题人工确认触发器：基于 family_members 校验家庭共管权限
CREATE OR REPLACE FUNCTION require_parent_confirmation() RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  fam_id UUID;
  actor_raw TEXT;
  actor_id UUID;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.paper_id IS DISTINCT FROM OLD.paper_id THEN
      RAISE EXCEPTION 'Question paper ownership cannot be changed';
    END IF;
    IF NEW.review_decision IS NOT DISTINCT FROM OLD.review_decision
      AND NEW.confirmed_by IS NOT DISTINCT FROM OLD.confirmed_by
      AND NEW.confirmed_at IS NOT DISTINCT FROM OLD.confirmed_at THEN
      RETURN NEW;
    END IF;
  END IF;
  IF NEW.review_decision = 'pending' AND TG_OP = 'INSERT' THEN
    RETURN NEW;
  END IF;

  actor_raw := NULLIF(current_setting('app.parent_id', true), '');
  IF actor_raw IS NULL
    OR actor_raw !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN
    RAISE EXCEPTION 'Parent authentication context required';
  END IF;
  actor_id := actor_raw::uuid;

  SELECT c.family_id INTO fam_id
  FROM papers p
  JOIN children c ON c.id = p.child_id
  WHERE p.id = NEW.paper_id;

  IF fam_id IS NULL OR NOT EXISTS (
    SELECT 1
    FROM family_members fm
    WHERE fm.family_id = fam_id AND fm.user_id = actor_id
  ) THEN
    RAISE EXCEPTION 'Parent authentication context required';
  END IF;

  IF NEW.confirmed_by IS NOT NULL AND (
    NEW.confirmed_by IS DISTINCT FROM actor_id
    OR NOT EXISTS (
      SELECT 1
      FROM family_members fm
      WHERE fm.family_id = fam_id AND fm.user_id = NEW.confirmed_by
    )
  ) THEN
    RAISE EXCEPTION 'Confirmation must belong to paper parent';
  END IF;

  IF EXISTS (SELECT 1 FROM mistakes WHERE question_id = NEW.id)
    AND NEW.review_decision <> 'confirmed_wrong' THEN
    RAISE EXCEPTION 'Remove formal mistake before changing decision';
  END IF;

  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION require_confirmed_mistake() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM questions q
    JOIN papers p ON p.id = q.paper_id
    JOIN children c ON c.id = p.child_id
    JOIN family_members fm ON fm.family_id = c.family_id AND fm.user_id = q.confirmed_by
    WHERE q.id = NEW.question_id
      AND q.review_decision = 'confirmed_wrong'
      AND q.confirmed_at IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'Only parent-confirmed wrong questions may become mistakes';
  END IF;
  RETURN NEW;
END $$;
