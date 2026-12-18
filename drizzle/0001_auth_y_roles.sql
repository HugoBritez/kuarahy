CREATE TABLE `asignaciones` (
	`id` text PRIMARY KEY NOT NULL,
	`usuario_id` text NOT NULL,
	`rol` text NOT NULL,
	`zona_k` text,
	`categoria` text,
	`creado_por` text,
	`creado` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`zona_k`) REFERENCES `zonas`(`k`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`creado_por`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `asignaciones_usuario_idx` ON `asignaciones` (`usuario_id`);--> statement-breakpoint
CREATE TABLE `auditoria` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`usuario_id` text,
	`objeto` text NOT NULL,
	`registro_id` text,
	`accion` text NOT NULL,
	`datos` text,
	`ip` text,
	`creado` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `auditoria_registro_idx` ON `auditoria` (`objeto`,`registro_id`);--> statement-breakpoint
CREATE INDEX `auditoria_creado_idx` ON `auditoria` (`creado`);--> statement-breakpoint
CREATE INDEX `auditoria_usuario_idx` ON `auditoria` (`usuario_id`);--> statement-breakpoint
CREATE TABLE `cuentas` (
	`id` text PRIMARY KEY NOT NULL,
	`usuario_id` text NOT NULL,
	`cuenta_id` text NOT NULL,
	`proveedor` text NOT NULL,
	`access_token` text,
	`refresh_token` text,
	`id_token` text,
	`access_token_expira` text,
	`refresh_token_expira` text,
	`scope` text,
	`password` text,
	`creado` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`actualizado` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `cuentas_usuario_idx` ON `cuentas` (`usuario_id`);--> statement-breakpoint
CREATE TABLE `invitaciones` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`rol` text NOT NULL,
	`zona_k` text,
	`categoria` text,
	`token_hash` text NOT NULL,
	`invitado_por` text,
	`expira` text NOT NULL,
	`aceptada` text,
	`aceptada_por` text,
	`revocada` text,
	`creado` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`zona_k`) REFERENCES `zonas`(`k`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`invitado_por`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`aceptada_por`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `invitaciones_token_hash_unique` ON `invitaciones` (`token_hash`);--> statement-breakpoint
CREATE INDEX `invitaciones_email_idx` ON `invitaciones` (`email`);--> statement-breakpoint
CREATE UNIQUE INDEX `invitaciones_pendiente_idx` ON `invitaciones` (`email`) WHERE "invitaciones"."aceptada" is null and "invitaciones"."revocada" is null;--> statement-breakpoint
CREATE TABLE `sesiones` (
	`id` text PRIMARY KEY NOT NULL,
	`usuario_id` text NOT NULL,
	`token` text NOT NULL,
	`expira` text NOT NULL,
	`ip` text,
	`navegador` text,
	`creado` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`actualizado` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sesiones_token_unique` ON `sesiones` (`token`);--> statement-breakpoint
CREATE INDEX `sesiones_usuario_idx` ON `sesiones` (`usuario_id`);--> statement-breakpoint
CREATE TABLE `usuarios` (
	`id` text PRIMARY KEY NOT NULL,
	`nombre` text NOT NULL,
	`email` text NOT NULL,
	`email_verificado` integer DEFAULT false NOT NULL,
	`imagen` text,
	`activo` integer DEFAULT true NOT NULL,
	`creado` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`actualizado` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `usuarios_email_unique` ON `usuarios` (`email`);--> statement-breakpoint
CREATE TABLE `verificaciones` (
	`id` text PRIMARY KEY NOT NULL,
	`identificador` text NOT NULL,
	`valor` text NOT NULL,
	`expira` text NOT NULL,
	`creado` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`actualizado` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `verificaciones_identificador_idx` ON `verificaciones` (`identificador`);