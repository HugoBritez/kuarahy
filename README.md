# Kuarahy

Plataforma para coordinar la ayuda durante la emergencia por el temporal y la
crecida del río en Asunción y Central (Paraguay, diciembre 2026). Reemplaza por
completo a la página anterior de `accioncatolicapy.com/emergencia`.

> **Estado:** recién arrancando. Hoy solo hay una pantalla de placeholder.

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

## Cómo trabajamos

- Cada cambio en una rama propia y un pull request a `main`.
- Los cambios en la base van como archivos versionados, que se puedan volver
  a correr sin romper nada.

## Créditos

Los límites de barrios de Asunción de la versión anterior vienen de
OpenStreetMap (© colaboradores de OpenStreetMap, licencia ODbL). Si se
reutilizan, hay que mantener esta atribución.
