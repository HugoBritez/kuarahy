# Estado del proyecto

Documento para retomar el trabajo sin perder contexto. Se actualiza con cada
etapa. Última actualización: 18/12/2026.

> No incluye datos reales ni secretos. Si lo vas a editar, mantenlo así.

## Qué es Kuarahy

Plataforma para coordinar la ayuda por la emergencia (temporal y crecida del
río, diciembre 2026) en Asunción y Central, Paraguay. Nació como iniciativa de
la Acción Católica del Paraguay, a partir de la página Emergencia nacional
(accioncatolicapy.com/emergencia), y la retoma Levantamos Paraguay S.O.S.
**Reemplaza por completo a la página anterior.**

Objetivo en una frase: que cualquier persona encuentre rápido dónde ayudar y se
sume, y que los coordinadores puedan organizar y dar seguimiento a toda esa
colaboración.

Conecta: **personas + voluntarios + ciudades + necesidades + recursos + equipos
de trabajo.**

## Requerimientos (resumen del documento de Levantamos Paraguay)

**Principio central:** facilidad de uso, perfecto desde el celular. La
inscripción inicial pide solo nombre, teléfono, ciudad y área de interés; lo
demás se completa después. Nada de formularios largos.

**Categorías de trabajo (12):** alimentación (ollas y comedores), ropa y
primera necesidad, salud, construcción y reconstrucción, limpieza (árboles,
residuos, mingas), protección y rescate animal, evacuaciones y rescates,
servicios públicos (zonas sin luz de ANDE o sin agua de ESSAP, con contactos de
reclamo), agua y saneamiento, logística y transporte, comunicación y
tecnología, asistencia social y recreación.

**Funciones:**
- Mapa de necesidades: ollas, refugios, centros de acopio, zonas afectadas,
  puntos de asistencia, lugares que necesitan voluntarios.
- Registro de familias (acceso privado): ubicación, composición, necesidades y
  seguimiento.
- Voluntarios: inscripción rápida, ciudad, equipo, disponibilidad y enlaces
  directos a grupos de WhatsApp.
- Donaciones: registro, inventario, acopio y distribución.
- Operaciones: responsables, seguimiento de solicitudes y resultados.
- Actividades: calendario de mingas, jornadas, recreación y convocatorias.
- Prevención: alertas meteorológicas e hidrológicas y zonas vulnerables.

**Organización territorial:** grupos y coordinaciones por ciudad, cruzados con
las categorías. Prioridad inicial: Lambaré, Limpio, Mariano Roque Alonso y el
resto de Central.

**Administración:** usuarios individuales, permisos diferenciados, registro de
modificaciones y protección de la información privada.

**Prioridad:** conservar lo que ya funcionaba en la plataforma anterior,
mejorarlo e incorporar lo nuevo de a poco.

## Decisiones tomadas

| Tema | Decisión | Por qué |
|---|---|---|
| Framework | SvelteKit 3 con Svelte 5 y TypeScript | Liviano para celulares viejos |
| Gestor de paquetes | **bun** | Es el que usa el equipo |
| Hosting | **Cloudflare Workers**, con dominio kuarahy.sauxstudio.com | Gratis a esta escala, rápido, todo en un lugar |
| Adaptador | `@sveltejs/adapter-cloudflare@^8` (la v8 es la de SvelteKit 3) | La v10 exige `cloudflare.config.ts` |
| Base de datos | **Cloudflare D1** (SQLite) con **Drizzle** | Cerca del Worker, no expuesta a internet, gratis. Se evaluó Postgres en Railway y se descartó por latencia y por tener que exponer la base |
| Acceso a la base | Solo desde el servidor de SvelteKit; el navegador nunca habla con la base | Más seguro para datos de familias |
| UI | Librería propia en `src/lib/ui/` (Bits UI + Tailwind 4), copiada y limpiada de otro proyecto | Ya probada, accesible |
| Flujo de trabajo | Ramas y pull requests; `main` protegido, es la rama de deploy | Ver `CONTRIBUTING.md` |
| Créditos | Siempre visibles (pie de página y README) | Regla del proyecto |

## Estado actual

**En producción:** https://kuarahy.sauxstudio.com, hoy solo una pantalla de
placeholder con el aviso 132 / 911 y el pie de créditos.

**Repositorio:** https://github.com/HugoBritez/kuarahy. `main` protegido (todo
entra por PR, sin force-push ni borrado, conversaciones resueltas). Cada merge a
`main` dispara el deploy automático de Cloudflare (Workers Builds). Las ramas
de PR generan una vista previa.

**Base de datos D1 `kuarahy`** (región de América del Norte), con la migración
inicial aplicada y datos cargados: 17 zonas, 70 barrios, 31 lugares con 57
novedades, 23 organizaciones, 90 refugios, 9 grupos de WhatsApp, 3 formularios y
las cifras oficiales. **Todavía no hay ninguna página ni endpoint que lea de
ella.**

**Esquema actual:** cubre solo la parte pública (zonas, barrios, lugares y
novedades, organizaciones, refugios, grupos, formularios y situación oficial).
Los campos con teléfonos de personas y links de grupos están marcados como
sensibles en `src/lib/server/db/schema.ts`.

**No existe todavía:** autenticación, usuarios, roles, auditoría, voluntarios,
familias, pedidos de ayuda, donaciones, actividades, alertas, mapa ni formularios.

## Cómo se carga y se mantiene la base

- Los datos reales **nunca** van a git. Viven en D1.
- Los datos iniciales vinieron de un zip de datos públicos (fuera del repo).
  `bun run db:cargar -- <carpeta> [--remote]` los carga desde una carpeta
  externa; se niega a correr si la carpeta está dentro del repo y, en remoto, si
  la base ya tiene lugares (salvo `--forzar`).
- Cambios de esquema: editar `src/lib/server/db/schema.ts`, `bun run db:generar`
  y `bun run db:migrar:local` o `bun run db:migrar` (producción).
- Datos que el origen trae incompletos: 5 barrios sin coordenadas, una zona
  comodín ("Otra ciudad de Central") sin centro, 2 lugares con un barrio escrito
  a mano (se guarda en `barrio_otro`) y 16 lugares sin ubicación en el mapa.

## Trampas ya encontradas (no repetir)

- `cf`, la CLI nueva de Cloudflare, **todavía no soporta SvelteKit**: se usa
  `wrangler`.
- Cloudflare construye con **npm y Node 24**: `devEngines` debe ser laxo
  (`node >=22`, `onFail: warn`) o el deploy falla con `EBADDEVENGINES`.
- Las vistas previas de PR corren `wrangler preview` y necesitan el bloque
  `"previews": {}` en `wrangler.jsonc`.
- Las vistas previas **heredan el binding de la base de producción**. Hoy no
  importa porque nada lee de ella; cuando algo lea, darles una base propia.
- Al agregar `routes` con dominio propio, la dirección `*.workers.dev` queda
  desactivada.
- No incluir `worker-configuration.d.ts` en `tsconfig`: rompe `svelte-check`. Los
  tipos de la base se importan de `@cloudflare/workers-types`.
- En el servidor de desarrollo, el primer pedido puede dar 500 una vez (arranque
  en frío de Vite); el siguiente da 200.

## Hoja de ruta propuesta

1. **Autenticación y roles** (ver abajo). Bloquea casi todo lo demás.
2. **Inscripción de voluntarios:** nombre, teléfono, ciudad y área; con
   consentimiento y solo lo mínimo. No necesita cuenta.
3. **Mapa público por ciudad:** lecturas desde D1 con caché en el borde (1 a 2
   minutos), sin exponer contactos sensibles.
4. **Pedidos de ayuda de familias** (privado): formulario público de envío y hoja
   de ruta para coordinación, con estados Nuevo / Alguien va / Resuelto /
   Descartado, asignación y notas. La versión anterior agrupaba por zona y
   armaba recorridos de hasta 10 paradas para Google Maps.
5. **Coordinación por ciudad y categoría**, con permisos.
6. **Donaciones e inventario,** actividades y calendario.
7. **Prevención:** alertas y zonas vulnerables.

## Autenticación (a decidir)

Propuesta, pendiente de confirmar:
- **Coordinadores:** cuenta individual con **código por email**, alta por
  invitación de un administrador o lista cerrada. Para cuentas sensibles,
  segundo factor.
- **Voluntarios:** sin cuenta para anotarse.
- **Implementación:** sesiones propias en D1 con Drizzle, validadas en el
  servidor, cookies seguras. Tablas nuevas: usuarios, roles, sesiones y
  registro de auditoría.
- Alternativas evaluadas: código por WhatsApp o SMS (cuesta por mensaje),
  Google (depende de un tercero) y contraseña propia (peor seguridad y soporte).

## Preguntas abiertas

1. **Auth:** ¿quién puede ser coordinador y cómo se da de alta? ¿Qué roles hay y
   qué ve cada uno (por ejemplo, ¿un coordinador de Lambaré ve solo Lambaré)?
2. **Correo:** ¿qué servicio envía los códigos (Cloudflare Email Service u otro)?
3. **Plan de Cloudflare:** ¿contratar Workers Paid (US$ 5 por mes) antes de abrir
   el formulario de pedidos? Sube los límites de lectura y extiende la
   recuperación de datos a 30 días.
4. **Créditos:** ¿se nombra a la persona que creó la página original? Hoy el pie
   y el README acreditan a la Acción Católica del Paraguay, a OpenStreetMap y a la
   Municipalidad de Asunción.
5. **Refugios de la Municipalidad:** confirmar que sus datos se pueden reutilizar.
6. **Reporte privado de seguridad:** el link de las plantillas de issues lo
   usa, pero la función no está activada en el repo.
7. **Revisiones:** el PR no exige aprobaciones (trabaja una sola persona). Con
   más gente, subir a 1 y activar la revisión obligatoria de `CODEOWNERS`.
8. **CI:** falta un check que corra `check` y `build` y que sea obligatorio para
   mergear.
9. **Voluntarios:** la versión anterior cerró a propósito la carga de teléfonos.
   Reabrirla exige consentimiento, recolectar lo mínimo y acceso solo para
   coordinadores.

## Dónde mirar

- Reglas de trabajo y privacidad: [CONTRIBUTING.md](../CONTRIBUTING.md)
- Comandos y stack: [README.md](../README.md)
- Esquema de la base: `src/lib/server/db/schema.ts`
- Carga de datos: `scripts/cargar-datos.ts`
- Configuración de Cloudflare: `wrangler.jsonc`
