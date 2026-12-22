ALTER TABLE Inbox ADD COLUMN country_code text;
ALTER TABLE Inbox ADD COLUMN ip_hash text;
ALTER TABLE Inbox ADD COLUMN filtered integer NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS BlockedIPs (
    ip_hash text PRIMARY KEY NOT NULL,
    created_at integer NOT NULL DEFAULT (unixepoch()),
    source_entry_id integer
);

CREATE TABLE IF NOT EXISTS WordFilters (
    id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
    term text NOT NULL COLLATE NOCASE UNIQUE,
    created_at integer NOT NULL DEFAULT (unixepoch())
);
