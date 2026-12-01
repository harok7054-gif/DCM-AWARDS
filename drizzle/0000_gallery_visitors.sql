CREATE TABLE gallery_visitors (
  slot integer PRIMARY KEY NOT NULL,
  uid text NOT NULL UNIQUE,
  token text NOT NULL UNIQUE,
  seen integer NOT NULL,
  x real NOT NULL,
  z real NOT NULL,
  yaw real NOT NULL DEFAULT 0,
  posture text NOT NULL DEFAULT 'stand',
  seat text UNIQUE,
  walking integer NOT NULL DEFAULT 0,
  wave integer NOT NULL DEFAULT 0,
  jump integer NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE gallery_messages (
  id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  uid text NOT NULL,
  slot integer NOT NULL,
  nonce text NOT NULL,
  sent integer NOT NULL,
  body text NOT NULL,
  UNIQUE (uid,nonce)
);
--> statement-breakpoint
CREATE INDEX gallery_messages_sent ON gallery_messages (sent);
