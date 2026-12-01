CREATE TABLE gallery_admin_sessions (digest text PRIMARY KEY NOT NULL, expiry integer NOT NULL);
--> statement-breakpoint
CREATE INDEX gallery_admin_expiry ON gallery_admin_sessions(expiry);
--> statement-breakpoint
CREATE TABLE gallery_login_limits (scope text PRIMARY KEY NOT NULL, expiry integer NOT NULL, attempts integer NOT NULL);
--> statement-breakpoint
CREATE TABLE gallery_media_index (url text PRIMARY KEY NOT NULL);
