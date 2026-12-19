# Kuarahy

Plataforma para coordinar la ayuda durante la emergencia por el temporal y la
crecida del río en Asunción y Central (Paraguay, diciembre 2026). Reemplaza por
completo a la página anterior de `accioncatolicapy.com/emergencia`.

> **Estado:** v1 en marcha — mapa público con caché en el borde, carga comunitaria de lugares y novedades, inscripción de voluntarios en 12 categorías, pedidos privados de familias y panel interno por rol, zona y categoría.

[Hoja de ruta para las próximas sesiones](docs/hoja-de-ruta.md)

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

Features principales: `emergencia` (mapa público, detalle e historial de lugares, alta con pin/GPS/Maps y moderación), `voluntarios` (inscripción sin cuenta en 12 áreas y gestión interna), `pedidos` (pedidos privados de familias y hoja de ruta), `acceso` (entrar y salir), `permisos` (roles y controles), `equipo` (invitaciones y asignaciones) y `panel`.

## Desarrollo

```bash
bun install
bun run dev        # servidor local
bun run check      # tipos y svelte-check
bun run build      # build de producción
```

### Probar la PWA en local

Ejecutá `bun run build` y después `bunx wrangler dev --local --ip 127.0.0.1 --port 4197 --infer-origin-from-routes=false`.
Abrí http://127.0.0.1:4197/ con conexión y esperá a que el navegador active el service worker.
La instalación está en **Más → Instalar Kuarahy**. El servidor de desarrollo de Vite no guarda recursos para uso sin conexión.

Para probar, desactivá la red y recargá la portada. Comprobá que aparezca la fecha de la copia,
que puedas buscar lugares y que al recuperar la conexión desaparezca el aviso.
La copia contiene la portada pública y los recursos de la compilación. Los barrios y puntos
siguen visibles sin los mosaicos externos. El panel requiere conexión. Los formularios
no se guardan ni se reenvían automáticamente.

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

## Archivos del perfil

Desde Ayudar → Mi perfil → Mis archivos, cada persona con sesión de Google
puede subir, descargar o eliminar hasta cinco PDF, JPG, PNG o WebP de 5 MB
cada uno. Los archivos pertenecen a la cuenta, incluso antes de inscribirse.
Coordinación no tiene acceso desde el panel.

El Worker usa el binding `ARCHIVOS` del bucket privado de Cloudflare R2
`kuarahy-archivos-privados`. El servidor determina la carpeta según la sesión.
En desarrollo, Wrangler usa almacenamiento local. No se necesitan claves S3.

## Acceso de voluntarios y del equipo coordinador

En Ayudar se puede continuar sin cuenta o entrar con Google. La inscripción sin
cuenta se gestiona por 30 días desde el mismo navegador. Para usarla en otro
dispositivo, entrá en Mi perfil desde el original, iniciá sesión con Google
y confirmá la vinculación. Al inscribirte con sesión iniciada se vincula directamente.
El panel requiere un rol de coordinación asignado. La cuenta de Google por sí
sola no otorga permisos. Ambos flujos usan [Better Auth](https://www.better-auth.com) y el mismo callback.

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

## Donaciones e inventario

Desde **Donar** se puede ofrecer un producto en un punto activo sin crear una cuenta.
El código identifica la oferta al llegar. La persona puede cambiar la cantidad pendiente o cancelarla
en ese navegador mientras conserve la cookie de aportes, que dura 90 días desde la última consulta.

En **Coordinación → Donaciones** se confirma cuánto llegó, incluso si la entrega fue parcial.
**Entrada** permite registrar lo que llega sin una oferta previa. El inventario distingue punto,
producto, unidad y lote. Las cantidades son enteras y los vencimientos se interpretan en hora de Paraguay.
Cada reserva y entrega requiere un pedido de la misma zona. El código del pedido figura en su detalle.
Para distribuir varios lotes se registra una operación por lote. Los lotes vencidos quedan fuera del disponible.
El historial muestra los 100 movimientos más recientes del alcance permitido. Cada traslado se registra
en ambos puntos en una sola transacción. Las necesidades de cada lugar provienen de su ficha pública.

Antes de desplegar, aplicar las migraciones D1 pendientes con Wrangler. Las migraciones 0006 a 0009
agregan columnas y se aplican una sola vez mediante el registro de migraciones. Configurar los valores
de Google como secretos de Workers para conservarlos en los despliegues.

## Producción

https://kuarahy.sauxstudio.com, en Cloudflare Workers.

## Créditos

Los créditos son parte del proyecto y se mantienen siempre: visibles en el pie
de la página y en este README.

- **Acción Católica del Paraguay** y **Levantamos Paraguay S.O.S.**: Kuarahy nació como iniciativa de la Acción Católica a partir de la página Emergencia nacional y continúa junto a Levantamos Paraguay.
- **OpenStreetMap y CARTO**: los límites de barrios de Asunción y la cartografía base son © colaboradores de OpenStreetMap (licencia ODbL), con mosaicos claros © CARTO.
- **Municipalidad de Asunción**: los refugios oficiales salen de su matriz de refugios (emergencia.asuncion.gov.py).
