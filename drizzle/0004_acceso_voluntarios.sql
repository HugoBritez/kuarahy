ALTER TABLE `voluntarios` ADD `sesion_hash` text;--> statement-breakpoint
ALTER TABLE `voluntarios` ADD `sesion_hasta` text;--> statement-breakpoint
ALTER TABLE `voluntarios` ADD `codigo_hash` text;--> statement-breakpoint
ALTER TABLE `voluntarios` ADD `codigo_hasta` text;--> statement-breakpoint
CREATE UNIQUE INDEX `voluntarios_sesion_hash_unique` ON `voluntarios` (`sesion_hash`);--> statement-breakpoint
CREATE UNIQUE INDEX `voluntarios_codigo_hash_unique` ON `voluntarios` (`codigo_hash`);