ALTER TABLE Inbox ADD COLUMN published_at integer;

UPDATE Inbox
SET published_at = created_at
WHERE status = 'published';
