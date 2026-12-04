ALTER TABLE gallery_visitors ADD COLUMN nickname TEXT;
--> statement-breakpoint
ALTER TABLE gallery_messages ADD COLUMN nickname TEXT;
--> statement-breakpoint
CREATE TABLE gallery_chat_policy (id INTEGER PRIMARY KEY CHECK(id=1), enabled INTEGER NOT NULL CHECK(enabled IN (0,1)), revision INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE gallery_snow_tracks (
  id INTEGER PRIMARY KEY AUTOINCREMENT, uid TEXT NOT NULL, sequence INTEGER NOT NULL,
  created INTEGER NOT NULL, min_x REAL NOT NULL, max_x REAL NOT NULL, min_z REAL NOT NULL, max_z REAL NOT NULL,
  steps TEXT NOT NULL, UNIQUE(uid,sequence)
);
--> statement-breakpoint
CREATE INDEX gallery_snow_tracks_created ON gallery_snow_tracks(created);
