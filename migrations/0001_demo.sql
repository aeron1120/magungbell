CREATE TABLE `terminal_call` (
	`call_id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`run_id` text NOT NULL,
	`terminal_id` text NOT NULL,
	`event_id` text NOT NULL,
	`action` text NOT NULL,
	`received_ms` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `one_call_per_event` ON `terminal_call` (`run_id`,`terminal_id`,`event_id`);--> statement-breakpoint
CREATE TABLE `operation_day` (
	`workspace` text NOT NULL,
	`service_date` text NOT NULL,
	`revision` integer NOT NULL,
	`snapshot` text NOT NULL,
	PRIMARY KEY(`workspace`, `service_date`)
);
--> statement-breakpoint
CREATE TABLE `seat_claim` (
	`run_id` text NOT NULL,
	`service_id` text NOT NULL,
	`seat_no` integer NOT NULL,
	`request_id` text NOT NULL,
	`received_ms` integer NOT NULL,
	PRIMARY KEY(`run_id`, `service_id`, `seat_no`)
);
