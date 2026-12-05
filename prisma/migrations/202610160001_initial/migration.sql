-- 数学成长岛 V1 PostgreSQL reference schema (PostgreSQL 15+)
-- This is a reference schema. Before production, generate numbered Prisma or SQL migrations.
-- gen_random_uuid() is built into PostgreSQL 15+.

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'parent' CHECK (role = 'parent'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE children (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  nickname TEXT NOT NULL,
  grade SMALLINT NOT NULL CHECK (grade BETWEEN 1 AND 9),
  textbook_version TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_children_parent ON children(parent_id);

CREATE TABLE papers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  child_id UUID NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  taken_on DATE,
  correction_mode TEXT NOT NULL DEFAULT 'mixed' CHECK (correction_mode IN ('marked','unmarked','mixed','unknown')),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','queued','processing','needs_review','completed','failed')),
  processing_version INT NOT NULL DEFAULT 0,
  failure_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_papers_child_created ON papers(child_id,created_at DESC);

CREATE TABLE paper_pages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  paper_id UUID NOT NULL REFERENCES papers(id) ON DELETE CASCADE,
  page_no SMALLINT NOT NULL CHECK (page_no > 0),
  original_file_path TEXT NOT NULL,
  processing_file_path TEXT,
  pixel_width INT CHECK (pixel_width > 0),
  pixel_height INT CHECK (pixel_height > 0),
  checksum_sha256 CHAR(64) NOT NULL,
  quality_status TEXT NOT NULL DEFAULT 'pending' CHECK (quality_status IN ('pending','pass','retake_suggested')),
  quality_notes JSONB NOT NULL DEFAULT '[]'::jsonb,
  redaction_mask JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(paper_id,page_no)
);

CREATE TABLE questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  paper_id UUID NOT NULL REFERENCES papers(id) ON DELETE CASCADE,
  page_id UUID NOT NULL REFERENCES paper_pages(id) ON DELETE CASCADE,
  question_no TEXT NOT NULL,
  question_key TEXT NOT NULL, -- stable app-side key e.g. page-2-q-13a
  bounding_box JSONB NOT NULL, -- normalized [x1,y1,x2,y2]; app validates 0..1
  mark_bounding_box JSONB,
  stem_text TEXT,
  student_answer_text TEXT,
  teacher_mark TEXT NOT NULL DEFAULT 'unclear' CHECK (teacher_mark IN ('right','wrong','partial','none','unclear')),
  ai_judgment TEXT NOT NULL DEFAULT 'uncertain' CHECK (ai_judgment IN ('correct','incorrect','uncertain','unanswered')),
  judgment_source TEXT NOT NULL DEFAULT 'ai_solution' CHECK (judgment_source IN ('teacher_mark','ai_solution','manual')),
  confidence NUMERIC(4,3) CHECK (confidence BETWEEN 0 AND 1),
  ai_explanation TEXT,
  uncertainty_reasons JSONB NOT NULL DEFAULT '[]'::jsonb,
  review_decision TEXT NOT NULL DEFAULT 'pending' CHECK (review_decision IN ('pending','confirmed_correct','confirmed_wrong','skipped')),
  parent_notes TEXT,
  printable_status TEXT NOT NULL DEFAULT 'blocked' CHECK (printable_status IN ('ready','requires_cleanup','blocked')),
  clean_question_path TEXT,
  revision INT NOT NULL DEFAULT 0,
  manually_created BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(paper_id,question_key)
);
CREATE INDEX idx_questions_paper_review ON questions(paper_id,review_decision);
CREATE INDEX idx_questions_page ON questions(page_id);

CREATE TABLE analysis_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  paper_id UUID NOT NULL REFERENCES papers(id) ON DELETE CASCADE,
  processing_version INT NOT NULL,
  stage TEXT NOT NULL CHECK (stage IN ('quality','layout','extract','mark','judge')),
  state TEXT NOT NULL CHECK (state IN ('queued','running','completed','failed')),
  model_id TEXT,
  request_key TEXT UNIQUE,
  input_tokens INT,
  output_tokens INT,
  estimated_cost_usd NUMERIC(14,6),
  result_json JSONB,
  error_code TEXT,
  started_at TIMESTAMPTZ,
  finished_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_runs_paper ON analysis_runs(paper_id,processing_version);

CREATE TABLE topics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  grade SMALLINT,
  parent_id UUID REFERENCES topics(id) ON DELETE SET NULL
);
CREATE TABLE question_topics (
  question_id UUID NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  topic_id UUID NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  PRIMARY KEY(question_id, topic_id)
);

CREATE TABLE mistakes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id UUID NOT NULL UNIQUE REFERENCES questions(id) ON DELETE CASCADE,
  error_reasons TEXT[] NOT NULL DEFAULT '{}',
  mastery_state TEXT NOT NULL DEFAULT 'learning' CHECK (mastery_state IN ('learning','reviewing','mastered','paused')),
  confirmed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_mistakes_state ON mistakes(mastery_state);

CREATE TABLE review_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mistake_id UUID NOT NULL UNIQUE REFERENCES mistakes(id) ON DELETE CASCADE,
  stage SMALLINT NOT NULL DEFAULT 0 CHECK(stage BETWEEN 0 AND 4),
  due_at TIMESTAMPTZ NOT NULL,
  last_outcome TEXT CHECK (last_outcome IN ('independent_correct','wrong','needed_help','skipped')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_review_due ON review_schedules(due_at);

CREATE TABLE review_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mistake_id UUID NOT NULL REFERENCES mistakes(id) ON DELETE CASCADE,
  performed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  outcome TEXT NOT NULL CHECK (outcome IN ('independent_correct','wrong','needed_help','skipped')),
  checked_by UUID NOT NULL REFERENCES users(id),
  notes TEXT,
  idempotency_key TEXT NOT NULL UNIQUE
);
CREATE INDEX idx_review_events_mistake ON review_events(mistake_id,performed_at DESC);

CREATE TABLE print_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  child_id UUID NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','processing','ready','failed')),
  question_ids UUID[] NOT NULL,
  clean_print_verified BOOLEAN NOT NULL DEFAULT false,
  worksheet_pdf_path TEXT,
  answers_pdf_path TEXT,
  error_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE review_audits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id UUID NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  actor_user_id UUID NOT NULL REFERENCES users(id),
  old_decision TEXT,
  new_decision TEXT,
  event_type TEXT NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_review_audits_question ON review_audits(question_id,created_at DESC);

-- All references to stored private files should resolve by the API after authorization;
-- never expose original_file_path or clean_question_path directly to clients.
-- Security: enforce child -> parent ownership at every request. Add row-level security
-- if the application will ever support untrusted direct database clients.

-- Phase A additions: opaque sessions and a parent confirmation gate.
CREATE TABLE sessions (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 token_hash CHAR(64) NOT NULL UNIQUE,
 expires_at TIMESTAMPTZ NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX sessions_expires_at_idx ON sessions(expires_at);
ALTER TABLE questions ADD COLUMN confirmed_by UUID REFERENCES users(id);
ALTER TABLE questions ADD COLUMN confirmed_at TIMESTAMPTZ;
ALTER TABLE questions ADD CONSTRAINT question_confirmation_complete CHECK (
 (review_decision IN ('confirmed_wrong','confirmed_correct') AND confirmed_by IS NOT NULL AND confirmed_at IS NOT NULL)
 OR (review_decision IN ('pending','skipped') AND confirmed_by IS NULL AND confirmed_at IS NULL)
);

-- Future review service must set app.parent_id transaction-locally after authentication.
-- Analysis workers do not set this context and cannot change parent decisions.
CREATE FUNCTION require_parent_confirmation() RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE owner_id UUID;
BEGIN
 IF TG_OP = 'UPDATE' THEN
  IF NEW.paper_id IS DISTINCT FROM OLD.paper_id THEN
   RAISE EXCEPTION 'Question paper ownership cannot be changed';
  END IF;
  IF NEW.review_decision IS NOT DISTINCT FROM OLD.review_decision
   AND NEW.confirmed_by IS NOT DISTINCT FROM OLD.confirmed_by
   AND NEW.confirmed_at IS NOT DISTINCT FROM OLD.confirmed_at THEN RETURN NEW; END IF;
 END IF;
 IF NEW.review_decision = 'pending' AND TG_OP = 'INSERT' THEN RETURN NEW; END IF;
 SELECT c.parent_id INTO owner_id FROM papers p JOIN children c ON c.id=p.child_id WHERE p.id=NEW.paper_id;
 IF current_setting('app.parent_id',true) IS DISTINCT FROM owner_id::text THEN
  RAISE EXCEPTION 'Parent authentication context required';
 END IF;
 IF NEW.confirmed_by IS NOT NULL AND NEW.confirmed_by IS DISTINCT FROM owner_id THEN
  RAISE EXCEPTION 'Confirmation must belong to paper parent';
 END IF;
 IF EXISTS(SELECT 1 FROM mistakes WHERE question_id=NEW.id) AND NEW.review_decision<>'confirmed_wrong' THEN
  RAISE EXCEPTION 'Remove formal mistake before changing decision';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER parent_confirmation BEFORE INSERT OR UPDATE ON questions FOR EACH ROW EXECUTE FUNCTION require_parent_confirmation();

CREATE FUNCTION require_confirmed_mistake() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM questions q JOIN papers p ON p.id=q.paper_id JOIN children c ON c.id=p.child_id
  WHERE q.id=NEW.question_id AND q.review_decision='confirmed_wrong'
  AND q.confirmed_by=c.parent_id AND q.confirmed_at IS NOT NULL) THEN
  RAISE EXCEPTION 'Only parent-confirmed wrong questions may become mistakes';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER confirmed_mistake BEFORE INSERT OR UPDATE OF question_id ON mistakes FOR EACH ROW EXECUTE FUNCTION require_confirmed_mistake();

CREATE FUNCTION require_matching_page() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM paper_pages WHERE id=NEW.page_id AND paper_id=NEW.paper_id) THEN
  RAISE EXCEPTION 'Question page must belong to its paper';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER matching_page BEFORE INSERT OR UPDATE ON questions FOR EACH ROW EXECUTE FUNCTION require_matching_page();
