CREATE TABLE `businesses` (
	`id` int AUTO_INCREMENT NOT NULL,
	`slug` varchar(180) NOT NULL,
	`name` varchar(180) NOT NULL,
	`category` varchar(120) NOT NULL,
	`phone` varchar(40) NOT NULL,
	`address` text NOT NULL,
	`description` text,
	`latitude` double NOT NULL,
	`longitude` double NOT NULL,
	`imageUrl` varchar(1024) NOT NULL,
	`imageKey` varchar(512) NOT NULL,
	`status` enum('pending','approved','rejected') NOT NULL DEFAULT 'pending',
	`rejectionReason` text,
	`submittedAt` timestamp NOT NULL DEFAULT (now()),
	`reviewedAt` timestamp,
	`approvedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `businesses_id` PRIMARY KEY(`id`),
	CONSTRAINT `businesses_slug_unique` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `votes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`businessId` int NOT NULL,
	`voterHash` varchar(128) NOT NULL,
	`value` enum('positive','negative') NOT NULL,
	`periodKey` varchar(32) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `votes_id` PRIMARY KEY(`id`),
	CONSTRAINT `votes_business_voter_period_uq` UNIQUE(`businessId`,`voterHash`,`periodKey`)
);
--> statement-breakpoint
CREATE INDEX `businesses_status_idx` ON `businesses` (`status`);--> statement-breakpoint
CREATE INDEX `businesses_category_idx` ON `businesses` (`category`);--> statement-breakpoint
CREATE INDEX `votes_business_period_idx` ON `votes` (`businessId`,`periodKey`);