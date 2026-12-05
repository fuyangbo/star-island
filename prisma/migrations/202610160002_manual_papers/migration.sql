ALTER TABLE papers ADD COLUMN client_key UUID;
ALTER TABLE papers ADD COLUMN revision INT NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX papers_child_id_client_key_key ON papers(child_id,client_key);
ALTER TABLE paper_pages ADD COLUMN rotation SMALLINT NOT NULL DEFAULT 0 CHECK(rotation IN (0,90,180,270));
ALTER TABLE paper_pages ADD COLUMN revision INT NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX paper_pages_paper_id_checksum_sha256_key ON paper_pages(paper_id,checksum_sha256);
