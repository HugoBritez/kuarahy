# Kuarahy | Gestión de tareas desde pedidos

Trabajá sobre el repositorio local de Kuarahy. Implementá un flujo funcional de tareas para coordinación y voluntariado, desde la creación hasta la verificación del resultado. Conservá los cambios locales de otros flujos. Leé las instrucciones del repositorio, README.md y docs/hoja-de-ruta.md. Inspeccioná el esquema, las migraciones y los componentes antes de decidir qué crear. Si el código difiere de este documento, usá el código como referencia y explicá la diferencia.

## Contexto que hay que preservar

- SvelteKit, Svelte 5, Bun, Drizzle y Cloudflare D1. Revisá src/lib/server/db/schema.ts, src/lib/features/pedidos, src/lib/features/voluntarios, src/lib/features/emergencia/panel-lugares.server.ts y src/routes/api/voluntariado/+server.ts.
- Los equipos de voluntarios usan gruposWhatsapp y voluntarios.grupoId. Una inscripción con estado activo y grupo asignado es una incorporación confirmada. Pendiente y contactado todavía esperan confirmación. Excluí bajas. El responsable del equipo es un usuario de coordinación y puede estar sin asignar. La disponibilidad declarada no garantiza presencia. Las asignaciones de roles de usuarios son permisos administrativos, independientes de la asignación de tareas.
- Conservá el mapa como pantalla inicial, la inscripción sin cuenta, el acceso opcional con Google y el perfil por sesión. Reutilizá accesoVoluntario, exigir, puede, condicionAlcance y evento. Revisá los tipos de tarea existentes antes de modelar tareas operativas.

## Recorrido mínimo de punta a punta

1. Desde el detalle de un pedido en coordinación, mostrar pendientes, en curso y terminadas. «Crear tarea» pide un título breve, hereda ciudad y área del pedido y permite agregar instrucciones, prioridad, fecha y hora límite de Paraguay, responsable, equipo y personas. Permití guardar sin asignar y repartir después.
2. Al elegir un equipo, mostrar integrantes confirmados dentro del alcance, su disponibilidad y la cantidad seleccionada. Permitir seleccionar varias personas, asignar o reasignar individualmente y retirar asignaciones con motivo. Evitar duplicados. Validar nuevamente en servidor. Si cambia el equipo o alguien sale, conservar el historial y señalar qué necesita reasignación.
3. En Ayudar → Mi perfil → Mis tareas, mostrar primero lo que requiere respuesta. Cada persona puede aceptar, rechazar, iniciar y comunicar que terminó con un resultado breve. Si rechaza, volver a mostrar la necesidad a coordinación. Conservar respuestas individuales. Marcar una participación como terminada no debe cerrar las de otras personas.
4. Coordinación verifica resultados, reabre con motivo o cierra la tarea. Mostrar en el pedido las tareas abiertas antes del cierre y registrar cualquier excepción. No cerrar el pedido automáticamente. En Inicio, incluir accesos filtrados a tareas vencidas y sin asignar. Contar colaboradores únicos por pedido, aunque participen en varias tareas.
5. Para esta entrega priorizá pedidos. Dejá documentado cómo reutilizar el modelo para actividades. Si ya existe un flujo privado de evidencias, integralo respetando los permisos. No publiques archivos ni habilites acceso público a datos de familias.

## Experiencia y protección de datos

Usá español paraguayo sencillo, verbos concretos, controles táctiles de al menos 44 px, texto legible y estados con texto además del color. Conservá la paleta de Kuarahy y los componentes Select, Dialog y Button. En móvil usá una hoja sobre el mapa con la acción principal visible por encima de la barra y del teclado. En escritorio aprovechá el panel. Mostrá estados vacíos, guardado, error de conexión y reintento sin borrar el borrador. Evitá solicitar información que ya se conoce.

Autorizá cada lectura y escritura por usuario, zona y categoría. Cada voluntario solo puede ver y responder sus asignaciones vigentes. No exponer teléfonos, notas privadas, enlaces de WhatsApp ni domicilios en datos públicos o cachés compartidos. Validá estados y concurrencia, impedí dobles envíos y registrá los cambios con autor, fecha, estado anterior, nuevo y motivo, sin datos personales innecesarios. Usá migraciones aditivas y transacciones o lotes de D1 cuando corresponda.

## Pruebas y entrega

- Con datos ficticios, creá dos tareas en un pedido, asigná dos personas, hacé que una rechace, reasigná, registrá resultados y verificá el cierre. Comprobá el conteo único y que otra zona y otro voluntario no vean ni modifiquen datos ajenos.
- Probá también una baja, salida del equipo, doble envío, fecha vencida y pérdida de conexión. Verificá visualmente en 320 × 640, 390 × 844 y escritorio.
- Ejecutá bun run db:migrar:local si agregaste migraciones, bun test tests, bun run check y bun run build. Actualizá docs/hoja-de-ruta.md. Entregá rutas para probar, decisiones de datos y permisos, pruebas realizadas y límites pendientes. No hagas push, deploy, migraciones remotas ni envíes mensajes reales.
