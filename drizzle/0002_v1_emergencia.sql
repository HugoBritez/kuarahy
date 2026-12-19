CREATE TABLE IF NOT EXISTS `lugar_compromisos` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`lugar_id` text NOT NULL,
	`clave` text NOT NULL,
	`creado` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`lugar_id`) REFERENCES `lugares`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `compromisos_lugar_idx` ON `lugar_compromisos` (`lugar_id`);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `compromisos_unico_idx` ON `lugar_compromisos` (`lugar_id`,`clave`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `pedidos_familia` (
	`id` text PRIMARY KEY NOT NULL,
	`zona_k` text NOT NULL,
	`barrio_id` integer,
	`barrio_otro` text,
	`categoria` text NOT NULL,
	`urgente` integer DEFAULT false NOT NULL,
	`nombre_contacto` text NOT NULL,
	`telefono_contacto` text NOT NULL,
	`cantidad_personas` integer,
	`direccion` text,
	`mapa_url` text,
	`lat` real,
	`lng` real,
	`descripcion` text NOT NULL,
	`fuente` text,
	`consentimiento` integer NOT NULL,
	`estado` text DEFAULT 'nuevo' NOT NULL,
	`responsable` text,
	`asignado_por` text,
	`notas_coordinacion` text,
	`creado` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`actualizado` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`zona_k`) REFERENCES `zonas`(`k`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`barrio_id`) REFERENCES `barrios`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`asignado_por`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `pedidos_alcance_idx` ON `pedidos_familia` (`zona_k`,`categoria`,`estado`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `pedidos_estado_idx` ON `pedidos_familia` (`estado`,`urgente`,`creado`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `voluntarios` (
	`id` text PRIMARY KEY NOT NULL,
	`nombre` text NOT NULL,
	`telefono` text NOT NULL,
	`zona_k` text NOT NULL,
	`categoria` text NOT NULL,
	`categorias` text NOT NULL,
	`disponibilidad` text,
	`tiene_vehiculo` integer DEFAULT false NOT NULL,
	`lugar_id` text,
	`consentimiento` integer NOT NULL,
	`estado` text DEFAULT 'pendiente' NOT NULL,
	`notas` text,
	`creado` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`actualizado` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`zona_k`) REFERENCES `zonas`(`k`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`lugar_id`) REFERENCES `lugares`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `voluntarios_alcance_idx` ON `voluntarios` (`zona_k`,`categoria`,`estado`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `voluntarios_creado_idx` ON `voluntarios` (`creado`);