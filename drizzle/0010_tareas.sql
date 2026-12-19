CREATE TABLE IF NOT EXISTS `tareas` (
	`id` text PRIMARY KEY NOT NULL,
	`pedido_id` text,
	`zona_k` text NOT NULL,
	`categoria` text NOT NULL,
	`titulo` text NOT NULL,
	`instrucciones` text,
	`prioridad` text DEFAULT 'normal' NOT NULL,
	`limite` text,
	`responsable_id` text,
	`grupo_id` text,
	`estado` text DEFAULT 'abierta' NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`creado_por` text,
	`creado` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`actualizado` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`pedido_id`) REFERENCES `pedidos_familia`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`zona_k`) REFERENCES `zonas`(`k`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`responsable_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`grupo_id`) REFERENCES `grupos_whatsapp`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`creado_por`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `tareas_pedido_idx` ON `tareas` (`pedido_id`,`estado`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `tareas_alcance_idx` ON `tareas` (`zona_k`,`categoria`,`estado`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `tareas_limite_idx` ON `tareas` (`estado`,`limite`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `tarea_asignaciones` (
	`id` text PRIMARY KEY NOT NULL,
	`tarea_id` text NOT NULL,
	`voluntario_id` text NOT NULL,
	`estado` text DEFAULT 'asignada' NOT NULL,
	`resultado` text,
	`motivo` text,
	`asignado_por` text,
	`creado` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`respondido` text,
	`actualizado` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`tarea_id`) REFERENCES `tareas`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`voluntario_id`) REFERENCES `voluntarios`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`asignado_por`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `tarea_asignaciones_tarea_idx` ON `tarea_asignaciones` (`tarea_id`,`estado`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `tarea_asignaciones_voluntario_idx` ON `tarea_asignaciones` (`voluntario_id`,`estado`);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `tarea_asignaciones_vigente_idx` ON `tarea_asignaciones` (`tarea_id`,`voluntario_id`) WHERE "tarea_asignaciones"."estado" not in ('rechazada', 'retirada');
