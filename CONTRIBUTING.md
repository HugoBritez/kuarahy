# Cómo trabajamos

Kuarahy se usa en una emergencia real y mucha gente depende de que funcione.
Estas reglas existen para que sea fácil sumar ayuda sin romper nada.

## Reglas que no se negocian

1. **Datos privados, nunca en el repo.** Nada de datos de familias, voluntarios,
   teléfonos, ubicaciones ni capturas con datos reales. Ni en el código, ni en
   issues, ni en PRs, ni en commits. Para probar se usan datos inventados.
2. **Cero secretos en el código.** Claves, tokens y llaves van en variables de
   entorno (`.env`, que no se sube) o en los secretos de Cloudflare. Si se
   filtra una por error, se avisa **de inmediato** para rotarla; borrarla del
   historial no alcanza.
3. **No se publican alias ni cuentas de transferencia** a nombre de personas.
4. **Mobile first.** Casi todo el uso es desde el celular, con teléfonos viejos
   y datos débiles. Un cambio no está listo hasta probarlo en pantalla chica.
5. **Si hay riesgo de vida**, primero 132 (Bomberos) o 911. La página no
   reemplaza a los servicios de emergencia.

6. **Los créditos siempre.** Todo lo que se reutilice (datos, código, íconos,
   imágenes, tipografías) se acredita a quien corresponde, respetando su
   licencia. Se agrega al pie de la página y a la sección *Créditos* del README
   en el mismo PR que lo incorpora.

## Flujo de trabajo

`main` es la rama de deploy y está protegida: nadie sube directo, ni los
administradores.

1. Crea una rama desde `main` actualizada: `tipo/descripcion-corta`
   (por ejemplo `feat/formulario-pedidos`, `fix/mapa-en-ios`, `docs/readme`).
2. Haz commits chicos y claros, en español o inglés, en imperativo
   ("Agrega formulario de pedidos").
3. Antes de abrir el PR corre `bun run check` y `bun run build`: los dos
   tienen que pasar sin errores.
4. Abre un pull request a `main` con la plantilla completa. Un PR hace **una
   sola cosa**; si es grande, se parte.
5. Se resuelven los comentarios (es obligatorio) y recién ahí se mergea.
6. El merge a `main` es lo que se publica. No se mergea nada que no se pueda
   desplegar hoy.

## Qué se espera de un PR

- Describe **qué** cambia y **por qué**, y cómo se probó.
- Si toca la interfaz, incluye captura o video en pantalla de celular (sin datos
  reales).
- Si toca la base de datos, incluye el archivo de migración (ver abajo).
- No mezcla cambios de formato masivos con cambios de lógica.

## Base de datos

- Cada cambio es un archivo versionado y numerado, que se pueda **volver a
  correr sin romper nada** (idempotente).
- Nadie lee las tablas directo desde el navegador: el acceso va por funciones
  controladas y con seguridad por fila activada.
- Los datos reales no se tocan a mano. Cualquier cambio sobre datos reales lo
  hace una persona del equipo coordinador, y queda anotado.

## Código

- SvelteKit con Svelte 5 y TypeScript. Tipos estrictos: nada de `any` sin
  motivo anotado.
- Componentes de la librería en `src/lib/ui/`. Antes de crear uno nuevo, mira
  si ya existe.
- Todo texto de la interfaz en español de Paraguay, simple y directo. Piensa en
  alguien nervioso, con prisa y con el sol en la pantalla.
- Accesibilidad básica: se puede usar con teclado, los botones tienen nombre y
  el contraste es suficiente.
- Rendimiento: cuida el peso. Cada librería nueva se discute en el PR.
- Dependencias nuevas con `bun add`. Se usa bun, no npm ni pnpm.

## Deploy

- Producción: https://kuarahy.sauxstudio.com, en Cloudflare Workers.
- Lo publicado sale de `main`. Hoy el deploy lo hace una persona con acceso a
  Cloudflare después de mergear; más adelante será automático.
- Si algo se rompe en producción: se **revierte primero** (revert del PR), se
  investiga después.

## Seguridad

Si encuentras una falla de seguridad o datos expuestos, **no abras un issue
público**. Avisa de forma privada a quien administra el proyecto (en GitHub:
pestaña *Security* → *Report a vulnerability*).

## Trato entre personas

Se trabaja bajo presión y con voluntarios de todo tipo. Se asume buena fe, se
critica el código y no a la persona, y se agradece la ayuda.
