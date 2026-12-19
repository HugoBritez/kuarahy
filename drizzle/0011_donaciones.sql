CREATE TABLE IF NOT EXISTS `aportes` (
	`id` text PRIMARY KEY NOT NULL,
	`propietario` text NOT NULL,
	`punto` text NOT NULL,
	`producto` text NOT NULL,
	`categoria` text NOT NULL,
	`unidad` text NOT NULL,
	`cantidad` integer NOT NULL,
	`recibido` integer DEFAULT 0 NOT NULL,
	`cancelado` integer DEFAULT false NOT NULL,
	`version` integer DEFAULT 0 NOT NULL,
	`creado` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`punto`) REFERENCES `lugares`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `aportes_dueno` ON `aportes` (`propietario`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `aportes_punto` ON `aportes` (`punto`,`cancelado`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `movimientos` (
	`id` text PRIMARY KEY NOT NULL,
	`lote` text NOT NULL,
	`punto` text NOT NULL,
	`producto` text NOT NULL,
	`categoria` text NOT NULL,
	`unidad` text NOT NULL,
	`vence` text,
	`tipo` text NOT NULL,
	`cantidad` integer NOT NULL,
	`fisico` integer NOT NULL,
	`reservado` integer NOT NULL,
	`pedido` text,
	`aporte` text,
	`motivo` text NOT NULL,
	`actor` text NOT NULL,
	`creado` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`punto`) REFERENCES `lugares`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`pedido`) REFERENCES `pedidos_familia`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`aporte`) REFERENCES `aportes`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`actor`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `movimientos_lote` ON `movimientos` (`lote`,`punto`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `movimientos_punto` ON `movimientos` (`punto`,`categoria`);