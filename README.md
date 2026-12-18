# Kuarahy

Plataforma para coordinar la ayuda durante la emergencia por el temporal y la
crecida del río en Asunción y Central (Paraguay, diciembre 2026). Reemplaza por
completo a la página anterior de `accioncatolicapy.com/emergencia`.

> **Estado:** recién arrancando. Hoy solo hay una pantalla de placeholder.

## Origen

Kuarahy nació como iniciativa de la Acción Católica del Paraguay, a partir de
la página Emergencia nacional (accioncatolicapy.com/emergencia), creada para
que la gente supiera dónde hacía falta ayuda durante la emergencia de diciembre
de 2026.

## Qué va a hacer

- **Parte pública:** un mapa por barrios que muestra dónde hacen falta manos,
  con organizaciones, grupos y refugios.
- **Parte interna (coordinación):** pedidos de ayuda de familias con ubicación,
  hoja de ruta por zona, estados de cada pedido y quién va.

Los detalles se van definiendo; este README se actualiza con cada decisión.

## Reglas que no se negocian

- Los datos de familias y voluntarios **nunca** van a la parte pública ni al
  repositorio.
- No se publican alias ni cuentas de transferencia a nombre de personas.
- Nada de claves, llaves ni datos reales en el código: van en variables de
  entorno (`.env`), que no se suben.
- Mobile first: casi todo el uso es desde el celular, muchas veces con
  teléfonos viejos y datos débiles. Probar ahí antes de dar algo por listo.
- Si hay riesgo de vida, primero **132** (Bomberos) o **911**.

## Stack

- [SvelteKit](https://svelte.dev/docs/kit) con Svelte 5 y TypeScript
- Tailwind CSS 4
- [Bits UI](https://bits-ui.com) para los componentes accesibles
- bun como gestor de paquetes

La librería de componentes vive en `src/lib/ui/` (botones, formularios,
diálogos, layout, toasts) y se importa desde `#lib/ui/index.js`. El color de
marca se cambia con `--brand` en `src/app.css`.

### Estructura

El código se ordena por funcionalidad, como en KiosKit:

```
src/lib/features/<feature>/
  *.server.ts      lógica de servidor (cargar datos, acciones, permisos)
  *.ts             lo que también usa el navegador
  views/           la pantalla completa de cada página
  components/      piezas propias de la feature
src/lib/shared/    lo que usan varias features (auditoría, tokens)
src/lib/server/db/ esquema y cliente de la base
src/lib/ui/        librería de componentes
src/routes/        rutas finas: llaman a la feature y renderizan su vista
```

Hoy hay cuatro features: `acceso` (entrar y salir), `permisos` (roles y
controles), `equipo` (invitaciones y asignaciones) y `panel`.

## Desarrollo

```bash
bun install
bun run dev        # servidor local
bun run check      # tipos y svelte-check
bun run build      # build de producción
```

## Base de datos

Cloudflare D1 (SQLite) con [Drizzle](https://orm.drizzle.team). Solo el servidor
de SvelteKit habla con la base: el navegador nunca.

```bash
bun run db:generar            # genera la migración tras cambiar el esquema
bun run db:migrar:local       # aplica migraciones en la base local
bun run db:migrar             # aplica migraciones en producción
bun run db:cargar -- <carpeta> [--remote]   # carga datos iniciales
```

- El esquema vive en `src/lib/server/db/schema.ts` y las migraciones en
  `drizzle/`. Eso es solo estructura.
- **Los datos reales nunca se suben a git.** `db:cargar` lee los archivos desde
  una carpeta fuera del repo y se niega a correr si la carpeta está adentro.
- En producción (`--remote`) la carga se niega a correr si la base ya tiene
  lugares, para no pisar cambios hechos desde la página.
- Los campos de contacto (teléfonos, links de grupos) están marcados como
  sensibles en el esquema y no se exponen en lecturas públicas.

## Acceso del equipo coordinador

Los voluntarios no necesitan cuenta. El equipo coordinador entra con Google
(con [Better Auth](https://www.better-auth.com), sesiones guardadas en D1) y
solo con invitación: sin una invitación pendiente para su email, no se crea la
cuenta.

- **Roles y permisos** viven en código, en `src/lib/features/permisos/permisos.ts`. Cada persona
  tiene una o más asignaciones (rol + zona + categoría; vacío = todas). Para
  cambiar un rol se cambia ese archivo y se abre un PR.
- **El control está en el servidor:** cada página o acción llama a
  `exigir(locals, 'permiso', { zonaK })` antes de leer o escribir. En la
  interfaz, `puede()` sirve solo para mostrar u ocultar.
- **Auditoría:** las invitaciones, aceptaciones y cambios de permisos quedan en
  la tabla `auditoria`, en el mismo batch que el cambio.
- Las invitaciones se crean en `/panel/equipo` y se mandan por WhatsApp; el link
  se muestra una sola vez (en la base queda solo el hash).

Para correrlo en local, copiá `.dev.vars.example` a `.dev.vars` y completalo.
En producción, los mismos valores van como secretos:

```bash
bunx wrangler secret put BETTER_AUTH_SECRET
bunx wrangler secret put GOOGLE_CLIENT_ID
bunx wrangler secret put GOOGLE_CLIENT_SECRET
```

El cliente OAuth de Google es de tipo "Aplicación web", con
`https://kuarahy.sauxstudio.com/api/auth/callback/google` (y la de
`localhost` para desarrollo) como URI de redirección autorizada.

El primer administrador se crea con un script, con el email en una variable de
entorno (nunca en el repo). Muestra el link de invitación, que vale 2 días:

```bash
KUARAHY_ADMIN_EMAIL=persona@gmail.com bun run admin:crear -- --remote
```

## Cómo trabajamos

`main` está protegido y es la rama de deploy: todo entra por pull request. Las
reglas completas (privacidad, flujo, base de datos, deploy, seguridad) están en
[CONTRIBUTING.md](CONTRIBUTING.md). Léelas antes de tu primer PR.

## Producción

https://kuarahy.sauxstudio.com, en Cloudflare Workers.

## Créditos

Los créditos son parte del proyecto y se mantienen siempre: visibles en el pie
de la página y en este README.

- **Acción Católica del Paraguay**: Kuarahy nació como iniciativa suya, a partir
  de la página Emergencia nacional.
- **OpenStreetMap**: los límites de barrios de Asunción de la versión anterior
  son © colaboradores de OpenStreetMap, licencia ODbL. Si se reutilizan, hay
  que mantener esta atribución.
- **Municipalidad de Asunción**: los refugios oficiales de la versión anterior
  salen de su matriz de refugios (emergencia.asuncion.gov.py).
