CREATE TABLE IF NOT EXISTS `Guestbook` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`message` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	CONSTRAINT "guestbook_name_max_length" CHECK(length("Guestbook"."name") <= 50),
	CONSTRAINT "guestbook_message_max_length" CHECK(length("Guestbook"."message") <= 300)
);
