-- Papers of a tour abroad (A1, visa, carnet, work permit) and the event step 'papers'. The CHECK
-- change rebuilds event_step_done (no own triggers; the sync triggers are installed at start).
CREATE TABLE `tour_paper` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`tour` text NOT NULL,
	`kind` text NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`due_date` text,
	`done_at` text,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`updated_at` text DEFAULT (datetime('now')) NOT NULL,
	CONSTRAINT "tour_paper_kind_check" CHECK("kind" IN ('a1', 'visa', 'carnet', 'work_permit', 'other'))
);
--> statement-breakpoint
CREATE INDEX `tour_paper_tour_idx` ON `tour_paper` (`tour`);--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_event_step_done` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`deal_memo_id` integer NOT NULL,
	`step` text NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`deal_memo_id`) REFERENCES `deal_memo`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "event_step_done_step_check" CHECK("step" IN ('contract', 'deposit', 'invoice', 'hotel', 'advancing', 'tickets', 'settlement', 'papers'))
);
--> statement-breakpoint
INSERT INTO `__new_event_step_done`("id", "deal_memo_id", "step", "created_at") SELECT "id", "deal_memo_id", "step", "created_at" FROM `event_step_done`;--> statement-breakpoint
DROP TABLE `event_step_done`;--> statement-breakpoint
ALTER TABLE `__new_event_step_done` RENAME TO `event_step_done`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `event_step_done_event_step_idx` ON `event_step_done` (`deal_memo_id`,`step`);