CREATE TABLE `InboxCards` (
	`entry_id` integer PRIMARY KEY NOT NULL,
	`png` blob NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`entry_id`) REFERENCES `Inbox`(`id`) ON UPDATE no action ON DELETE cascade
);
