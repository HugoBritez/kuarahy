ALTER TABLE `voluntarios` ADD `usuario_id` text REFERENCES usuarios(id);--> statement-breakpoint
CREATE UNIQUE INDEX `voluntarios_usuario_id_unique` ON `voluntarios` (`usuario_id`);