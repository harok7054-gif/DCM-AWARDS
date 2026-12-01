ALTER TABLE gallery_visitors ADD COLUMN height real;
--> statement-breakpoint
ALTER TABLE gallery_visitors ADD COLUMN muted integer NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE gallery_visitors ADD COLUMN direct integer NOT NULL DEFAULT 0;
--> statement-breakpoint
CREATE TABLE gallery_content (id integer PRIMARY KEY NOT NULL, version integer NOT NULL, body text NOT NULL, updated integer NOT NULL, operation text NOT NULL);
--> statement-breakpoint
CREATE TABLE gallery_changes (id integer PRIMARY KEY AUTOINCREMENT NOT NULL, happened integer NOT NULL, action text NOT NULL, detail text NOT NULL);
--> statement-breakpoint
CREATE TABLE gallery_closed_sessions (token text PRIMARY KEY NOT NULL, until_ms integer NOT NULL);
--> statement-breakpoint
CREATE TABLE gallery_signals (id integer PRIMARY KEY AUTOINCREMENT NOT NULL, sender text NOT NULL, recipient text NOT NULL, created integer NOT NULL, kind text NOT NULL, sdp text NOT NULL);
--> statement-breakpoint
CREATE INDEX gallery_signals_recipient ON gallery_signals(recipient,id);
--> statement-breakpoint
CREATE INDEX gallery_signals_created ON gallery_signals(created);
