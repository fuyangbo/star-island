ALTER TABLE questions ADD COLUMN clean_stem_text TEXT, ADD COLUMN clean_answer_text TEXT, ADD COLUMN knowledge_points TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE print_jobs ADD COLUMN request_key TEXT, ADD COLUMN title TEXT NOT NULL DEFAULT '数学复习练习';
CREATE UNIQUE INDEX print_jobs_request_key_key ON print_jobs(request_key);
ALTER TABLE analysis_runs ADD COLUMN reserved_usd NUMERIC(14,6) NOT NULL DEFAULT 0 CHECK(reserved_usd >= 0);
