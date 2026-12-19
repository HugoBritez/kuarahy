ALTER TABLE `grupos_whatsapp` ADD `responsable_id` text REFERENCES usuarios(id);--> statement-breakpoint
CREATE INDEX `voluntarios_grupo_idx` ON `voluntarios` (`grupo_id`,`estado`);