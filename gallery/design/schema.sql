PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS exhibitions (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, title TEXT NOT NULL, season TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('design_preview','draft','published','archived')),
  revision INTEGER NOT NULL DEFAULT 1 CHECK (revision>0)
);
CREATE TABLE IF NOT EXISTS assets (
  id TEXT PRIMARY KEY, storage_key TEXT NOT NULL UNIQUE, mime_type TEXT NOT NULL,
  width INTEGER NOT NULL CHECK (width>0), height INTEGER NOT NULL CHECK (height>0),
  alt_text TEXT NOT NULL, credit TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS works (
  id TEXT PRIMARY KEY, title TEXT NOT NULL, title_en TEXT NOT NULL, kind TEXT NOT NULL,
  description TEXT NOT NULL, creator_credit TEXT, sample INTEGER NOT NULL CHECK(sample IN (0,1)),
  image_id TEXT NOT NULL REFERENCES assets(id)
);
CREATE TABLE IF NOT EXISTS placements (
  exhibition_id TEXT NOT NULL REFERENCES exhibitions(id), work_id TEXT NOT NULL REFERENCES works(id),
  slot INTEGER NOT NULL CHECK (slot>0), wall TEXT NOT NULL CHECK(wall IN ('back','right','left')),
  offset_m REAL NOT NULL, PRIMARY KEY(exhibition_id,slot), UNIQUE(exhibition_id,work_id)
);
CREATE TABLE IF NOT EXISTS staff (
  subject TEXT PRIMARY KEY, role TEXT NOT NULL CHECK(role IN ('curator','jury','operator')),
  enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1))
);
CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY, exhibition_id TEXT NOT NULL REFERENCES exhibitions(id),
  kind TEXT NOT NULL CHECK(kind IN ('opening','tour','voting','ceremony')), title TEXT NOT NULL,
  starts_at_utc INTEGER NOT NULL, ends_at_utc INTEGER NOT NULL CHECK(ends_at_utc>starts_at_utc),
  status TEXT NOT NULL CHECK(status IN ('draft','scheduled','cancelled','finished')),
  UNIQUE(id,exhibition_id)
);
CREATE TABLE IF NOT EXISTS ballot_rounds (
  id TEXT PRIMARY KEY, exhibition_id TEXT NOT NULL, event_id TEXT NOT NULL,
  state TEXT NOT NULL CHECK(state IN ('draft','open','closed','published')),
  opens_at_utc INTEGER NOT NULL, closes_at_utc INTEGER NOT NULL CHECK(closes_at_utc>opens_at_utc),
  frozen_revision INTEGER NOT NULL CHECK(frozen_revision>0), rules_json TEXT NOT NULL,
  UNIQUE(id,exhibition_id), FOREIGN KEY(event_id,exhibition_id) REFERENCES events(id,exhibition_id)
);
CREATE TABLE IF NOT EXISTS candidates (
  round_id TEXT NOT NULL, exhibition_id TEXT NOT NULL, work_id TEXT NOT NULL,
  display_snapshot_json TEXT NOT NULL,
  PRIMARY KEY(round_id,work_id), FOREIGN KEY(round_id,exhibition_id) REFERENCES ballot_rounds(id,exhibition_id),
  FOREIGN KEY(exhibition_id,work_id) REFERENCES placements(exhibition_id,work_id)
);
-- Proposed audience rule: one confirmed ballot, per verified voter, per round.
CREATE TABLE IF NOT EXISTS votes (
  round_id TEXT NOT NULL, voter_key TEXT NOT NULL, work_id TEXT NOT NULL,
  request_key TEXT NOT NULL, cast_at_utc INTEGER NOT NULL,
  PRIMARY KEY(round_id,voter_key), FOREIGN KEY(round_id,work_id) REFERENCES candidates(round_id,work_id)
);
CREATE TABLE IF NOT EXISTS awards (
  round_id TEXT NOT NULL, prize_code TEXT NOT NULL, work_id TEXT NOT NULL,
  vote_count INTEGER NOT NULL CHECK(vote_count>=0), outcome_note TEXT NOT NULL,
  confirmed_by TEXT NOT NULL REFERENCES staff(subject), confirmed_at_utc INTEGER NOT NULL,
  PRIMARY KEY(round_id,prize_code,work_id), FOREIGN KEY(round_id,work_id) REFERENCES candidates(round_id,work_id)
);
CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY, actor TEXT NOT NULL REFERENCES staff(subject), action TEXT NOT NULL,
  entity_kind TEXT NOT NULL, entity_id TEXT NOT NULL, revision INTEGER, at_utc INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS placement_work ON placements(work_id);
CREATE INDEX IF NOT EXISTS round_work_count ON votes(round_id,work_id);
CREATE INDEX IF NOT EXISTS edition_events ON events(exhibition_id,starts_at_utc);

