-- "Gehört zu": a company's parent (branch or subsidiary). drizzle-kit drops ON DELETE on ADD
-- COLUMN, so it is written here by hand: deleting the parent keeps its branches.
ALTER TABLE `company` ADD `parent_company_id` integer REFERENCES company(id) ON DELETE set null;--> statement-breakpoint
CREATE INDEX `company_parent_idx` ON `company` (`parent_company_id`);
