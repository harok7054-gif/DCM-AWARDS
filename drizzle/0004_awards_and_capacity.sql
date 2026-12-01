CREATE TABLE gallery_room_config (id INTEGER PRIMARY KEY CHECK(id=1), capacity INTEGER NOT NULL CHECK(capacity BETWEEN 30 AND 120), revision INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE award_rounds (
 id TEXT PRIMARY KEY NOT NULL, title TEXT NOT NULL, phase TEXT NOT NULL CHECK(phase IN ('draft','open','closed','published')),
 closes INTEGER NOT NULL, picks INTEGER NOT NULL CHECK(picks>0), places INTEGER NOT NULL CHECK(places>0),
 tie_rule TEXT NOT NULL CHECK(tie_rule IN ('joint','jury')), catalog_version INTEGER NOT NULL,
 candidates TEXT NOT NULL, result TEXT, revision INTEGER NOT NULL, created INTEGER NOT NULL,
 opened INTEGER, closed INTEGER, published INTEGER
);
--> statement-breakpoint
CREATE TABLE award_batches (
 id TEXT PRIMARY KEY NOT NULL, round_id TEXT NOT NULL REFERENCES award_rounds(id), prefix TEXT NOT NULL,
 seed TEXT NOT NULL, quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 200),
 issued INTEGER NOT NULL, revoked INTEGER, UNIQUE(round_id,prefix)
);
--> statement-breakpoint
CREATE TABLE award_ballots (
 round_id TEXT NOT NULL REFERENCES award_rounds(id), batch_id TEXT NOT NULL REFERENCES award_batches(id),
 ordinal INTEGER NOT NULL, choices TEXT NOT NULL, receipt TEXT UNIQUE NOT NULL, cast_at INTEGER NOT NULL,
 PRIMARY KEY(round_id,batch_id,ordinal)
);
--> statement-breakpoint
CREATE INDEX award_rounds_public ON award_rounds(phase,created);
--> statement-breakpoint
CREATE INDEX award_batch_round ON award_batches(round_id,issued);
--> statement-breakpoint
CREATE INDEX gallery_visitors_seen ON gallery_visitors(seen);
