ALTER TABLE `appointment` ADD `blocks_band` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `band` ADD `foreign_tax_resident` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `deal_memo` ADD `option_until` text;--> statement-breakpoint
ALTER TABLE `deal_memo` ADD `option_rank` integer;