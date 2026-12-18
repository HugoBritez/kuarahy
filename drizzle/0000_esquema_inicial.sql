CREATE TABLE `barrios` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`nombre` text NOT NULL,
	`zona_k` text NOT NULL,
	`lat` real,
	`lng` real,
	`poligono` text,
	FOREIGN KEY (`zona_k`) REFERENCES `zonas`(`k`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `barrios_nombre_unique` ON `barrios` (`nombre`);--> statement-breakpoint
CREATE INDEX `barrios_zona_idx` ON `barrios` (`zona_k`);--> statement-breakpoint
CREATE TABLE `estados_novedad` (
	`k` text PRIMARY KEY NOT NULL,
	`nombre` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `formularios` (
	`id` text PRIMARY KEY NOT NULL,
	`nombre` text NOT NULL,
	`descripcion` text,
	`link` text NOT NULL,
	`fuente` text,
	`oculto` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE `grupos_whatsapp` (
	`id` text PRIMARY KEY NOT NULL,
	`nombre` text NOT NULL,
	`descripcion` text,
	`link` text NOT NULL,
	`fuente` text,
	`oculto` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE `lugares` (
	`id` text PRIMARY KEY NOT NULL,
	`nombre` text NOT NULL,
	`tipo_k` text NOT NULL,
	`estado` text DEFAULT 'activo' NOT NULL,
	`zona_k` text,
	`barrio_id` integer,
	`barrio_otro` text,
	`direccion` text,
	`mapa_url` text,
	`lat` real,
	`lng` real,
	`que_necesitan` text,
	`horario` text,
	`contacto` text,
	`quienes` text,
	`fuente` text,
	`verificado` integer DEFAULT false NOT NULL,
	`oculto` integer DEFAULT false NOT NULL,
	`creado` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`actualizado` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`tipo_k`) REFERENCES `tipos_tarea`(`k`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`zona_k`) REFERENCES `zonas`(`k`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`barrio_id`) REFERENCES `barrios`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `lugares_zona_idx` ON `lugares` (`zona_k`);--> statement-breakpoint
CREATE INDEX `lugares_barrio_idx` ON `lugares` (`barrio_id`);--> statement-breakpoint
CREATE INDEX `lugares_estado_idx` ON `lugares` (`estado`,`oculto`);--> statement-breakpoint
CREATE TABLE `novedades` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`lugar_id` text NOT NULL,
	`estado_k` text NOT NULL,
	`texto` text NOT NULL,
	`creado` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`lugar_id`) REFERENCES `lugares`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`estado_k`) REFERENCES `estados_novedad`(`k`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `novedades_lugar_idx` ON `novedades` (`lugar_id`,`creado`);--> statement-breakpoint
CREATE TABLE `organizaciones` (
	`id` text PRIMARY KEY NOT NULL,
	`nombre` text NOT NULL,
	`tipo_k` text NOT NULL,
	`zona_k` text,
	`barrio_id` integer,
	`barrio_otro` text,
	`que_hacen` text,
	`contacto` text,
	`redes` text,
	`verificado` integer DEFAULT false NOT NULL,
	`oculto` integer DEFAULT false NOT NULL,
	`creado` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`tipo_k`) REFERENCES `tipos_organizacion`(`k`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`zona_k`) REFERENCES `zonas`(`k`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`barrio_id`) REFERENCES `barrios`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `organizaciones_zona_idx` ON `organizaciones` (`zona_k`);--> statement-breakpoint
CREATE TABLE `refugios` (
	`id` text PRIMARY KEY NOT NULL,
	`nombre` text NOT NULL,
	`grupo` text NOT NULL,
	`sector` text,
	`propietario` text,
	`familias` integer,
	`contacto` text,
	`mapa_url` text,
	`lat` real,
	`lng` real
);
--> statement-breakpoint
CREATE TABLE `situacion_oficial` (
	`id` integer PRIMARY KEY NOT NULL,
	`familias` integer NOT NULL,
	`refugios` integer NOT NULL,
	`fecha` text NOT NULL,
	`fuente` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `tipos_organizacion` (
	`k` text PRIMARY KEY NOT NULL,
	`nombre` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `tipos_tarea` (
	`k` text PRIMARY KEY NOT NULL,
	`nombre` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `zonas` (
	`k` text PRIMARY KEY NOT NULL,
	`nombre` text NOT NULL,
	`grupo` text NOT NULL,
	`lat` real,
	`lng` real,
	`zoom` integer
);
