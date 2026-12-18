/*
 * Crea la invitación del primer administrador (o de uno nuevo, si nadie puede
 * entrar) y muestra el link para aceptarla.
 *
 *   KUARAHY_ADMIN_EMAIL=persona@gmail.com bun run admin:crear [--remote]
 *
 * El email va en una variable de entorno, nunca en el repo. Sin --remote
 * trabaja sobre la base local (desarrollo). La invitación vale 2 días; la
 * persona la acepta entrando con la cuenta de Google de ese email.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { hashToken, tokenNuevo } from '../src/lib/shared/server/tokens.server';

const remoto = process.argv.includes('--remote');
const email = process.env.KUARAHY_ADMIN_EMAIL?.trim().toLowerCase();
const origen = remoto ? 'https://kuarahy.sauxstudio.com' : 'http://localhost:5173';

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
	console.error('Falta KUARAHY_ADMIN_EMAIL con un email válido.');
	process.exit(1);
}

const q = (v: string) => `'${v.replace(/'/g, "''")}'`;
const token = tokenNuevo();
const id = crypto.randomUUID();
const ahora = new Date().toISOString();
const expira = new Date(Date.now() + 2 * 864e5).toISOString();

// Reemplaza una invitación pendiente al mismo email, como hace la pantalla de Equipo.
const sql = `
UPDATE invitaciones SET revocada = ${q(ahora)} WHERE email = ${q(email)} AND aceptada IS NULL AND revocada IS NULL;
INSERT INTO invitaciones (id, email, rol, token_hash, expira) VALUES (${q(id)}, ${q(email)}, 'administrador', ${q(await hashToken(token))}, ${q(expira)});
INSERT INTO auditoria (objeto, registro_id, accion, datos) VALUES ('invitacion', ${q(id)}, 'invitacion.crear', ${q(JSON.stringify({ rol: 'administrador', via: 'script' }))});
`;

// Por archivo y no por --command: así el email no queda en la lista de procesos.
const dir = mkdtempSync(join(tmpdir(), 'kuarahy-'));
const archivo = join(dir, 'admin.sql');
writeFileSync(archivo, sql);
const r = spawnSync(
	'bunx',
	['wrangler', 'd1', 'execute', 'kuarahy', remoto ? '--remote' : '--local', '--yes', '--file', archivo],
	{ encoding: 'utf8' }
);
rmSync(dir, { recursive: true, force: true });
if (r.status !== 0) {
	console.error(r.stderr || r.stdout);
	process.exit(1);
}

console.log(`Invitación de administrador creada. Vale 2 días y este link no se vuelve a mostrar:\n\n${origen}/invitacion/${token}\n`);
