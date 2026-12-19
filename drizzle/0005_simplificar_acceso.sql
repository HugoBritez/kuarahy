DROP INDEX `voluntarios_codigo_hash_unique`;--> statement-breakpoint
ALTER TABLE `voluntarios` DROP COLUMN `codigo_hash`;--> statement-breakpoint
ALTER TABLE `voluntarios` DROP COLUMN `codigo_hasta`;