# Kuarahy · Próximas sesiones

Objetivo: que coordinación pueda seguir cada pedido desde que entra hasta que se resuelve, saber quién está ayudando y qué víveres hay disponibles. Este documento describe trabajo pendiente. El orden de las sesiones y los criterios de prueba son propuestas.

## Evaluación de los requisitos de Levantamos Paraguay S.O.S.

La revisión cubre el repositorio local de Kuarahy. Para comparar el trabajo de Patricia con esta versión, queda contrastar los formularios, datos y flujos de la plataforma original de Acción Católica con su equipo.

| Área | Base disponible | Próximo resultado verificable |
| --- | --- | --- |
| Inscripción | Formulario móvil con nombre, teléfono, ciudad y área. Consentimiento explícito. Conserva el equipo o lugar de origen. | Medir con voluntarios cuánto tardan en anotarse y comprobar que coordinación encuentra la inscripción en su zona. |
| Territorio | Mapa, filtros, barrios, grupos y roles por zona y categoría. | Empezar en Lambaré, Limpio y Mariano Roque Alonso. Confirmar referentes, grupos y necesidades reales de cada ciudad antes de extender a Central. |
| Equipos | En Ayudar se buscan equipos por ciudad y área. En Mi perfil se puede cambiar de equipo dentro de la ciudad o salir sin borrar la inscripción. En Lugares se crean, editan y pausan equipos, se asignan responsables y se confirman integrantes. Disponibles cuenta a los confirmados con un horario declarado, excepto «No disponible». Desde Voluntarios, quienes tienen acceso a contactos y grupos pueden preparar una invitación privada por WhatsApp. | Clasificar los grupos anteriores con sus referentes y verificar sus invitaciones. Confirmar el envío manual en WhatsApp y registrar la incorporación en el panel. |
| Familias | Pedidos privados con ubicación, contacto, cantidad de personas y seguimiento. | Añadir composición familiar por grupos de edad, necesidades pendientes e historial de asistencias con acceso restringido. |
| Operaciones | Resumen, pedidos sin asignar, responsable, estados e historial. | Repartir tareas entre varias personas y registrar resultados, asistencia y entregas. |
| Donaciones | Aportes por punto, recepción parcial e inventario con reservas y entregas por pedido. | Vincular también con actividades cuando exista el calendario. |
| Actividades | Novedades e intención de asistencia por lugar. | Calendario por ciudad con fecha, cupos, referente y convocatoria para mingas, asistencia, prevención y recreación. |
| Servicios públicos | Área de trabajo disponible. | Registrar ANDE o ESSAP, ubicación, fecha, contacto privado, número de reclamo y estado informado por la institución responsable. |
| Prevención | Refugios y cifras oficiales. | Mostrar alertas meteorológicas e hidrológicas con fuente oficial, zona, vigencia y hora de actualización. Identificar zonas vulnerables y publicar pautas de preparación. |
| Administración | Cuentas individuales, permisos por territorio y categoría, auditoría y almacenamiento privado. | Probar roles reales y verificar cada módulo nuevo con cuentas de distintas zonas. |

Las doce áreas actuales cubren la lista solicitada. Para convocatorias específicas, detallar especialidades dentro de cada área, por ejemplo psicología y primeros auxilios en Salud, o juegos, talleres y cortes de pelo en Asistencia social y recreación.

## Decisiones de experiencia

El mapa es el punto de partida y queda debajo de cada pantalla pública. La barra flotante pierde la pestaña Mapa y conserva este orden en celular y escritorio.

| Posición | Acción | Qué abre |
| --- | --- | --- |
| 1 | Quiero ayudar | Lugares donde colaborar, inscripción y Mi perfil |
| 2 | Colaborar con víveres | Necesidades por zona, puntos de recepción y registro de un aporte |
| 3 | Pedir ayuda | Pedido privado con fotos y videos opcionales |
| 4 | Más | Opciones secundarias, información y acceso a coordinación |

Al cerrar una pantalla o volver atrás, recuperar el nivel anterior. Al cerrar la última, volver al mapa con el mismo centro, zoom, filtros y selección. Mantener la paleta original, evitar el desplazamiento de la página y dejar las acciones principales al alcance del pulgar. La lista sigue accesible desde el mapa.

## Sesión 1 · Terminar el panel de coordinación

- [ ] Recorrer Inicio, Pedidos, Lugares, Voluntarios y Equipo con roles distintos. Registrar qué acciones faltan, cuáles fallan y cuáles no respetan la zona o categoría.
- [x] Inicio muestra tareas vencidas y sin asignar, cada una abre la bandeja ya filtrada. Falta sumar novedades por revisar.
- [ ] Priorizar en Inicio los pedidos urgentes sin responsable y novedades por revisar. Cada contador debe abrir la lista correspondiente ya filtrada.
- [ ] Completar el recorrido de un pedido. Revisar, asignar, reasignar, registrar avances, resolver o descartar con motivo. Conservar quién hizo cada cambio y cuándo.
- [x] Crear tareas desde un pedido y repartirlas entre colaboradores, con responsable, equipo, prioridad, plazo y estado. Mi perfil → Mis tareas permite aceptar, rechazar, empezar y avisar que terminó. Ver «Tareas» más abajo.
- [ ] Crear tareas desde una actividad (el modelo ya lo admite, ver «Tareas»).

**Prueba de cierre.** Con cuentas de prueba, una persona recibe un pedido, asigna dos tareas y reasigna una. Cada voluntario ve lo suyo. Coordinación comprueba el resultado y cierra el pedido. Otra zona no puede consultar los datos privados. Repetir en celular y escritorio.

## Tareas (implementado en `feat/gestion-tareas`)

**Rutas para probar.** `/panel/pedidos?pedido=<id>` → sección Tareas. `/panel` → Tareas vencidas y Tareas sin asignar (abren `/panel/pedidos?estado=todos&tareas=vencidas|sin_asignar`). En el mapa: Ayudar → Mi perfil → Mis tareas.

**Datos.** Migración aditiva `0010_tareas.sql` con dos tablas:
- `tareas`: título, instrucciones, prioridad, límite (UTC, se carga y muestra en hora de Paraguay), responsable (usuario de coordinación), equipo (`grupos_whatsapp`), estado `abierta | cerrada | cancelada` y `version` para detectar cambios simultáneos. Zona y categoría se copian del pedido.
- `tarea_asignaciones`: una participación por persona. Estados `asignada → aceptada → en_curso → terminada`, o `rechazada` / `retirada`. Nunca se borran; un índice único parcial impide dos participaciones vigentes de la misma persona en la misma tarea.
- La fase que ve coordinación (pendiente, en curso, para verificar) sale de las participaciones. Terminar una participación no cierra las demás ni la tarea. Cerrar el pedido no cierra tareas y cerrar un pedido con tareas abiertas exige confirmarlo y queda como excepción en auditoría.
- Cada cambio va a `auditoria` (objeto `tarea`) en el mismo batch que el cambio, con autor, estado anterior, nuevo y motivo. `eventoSiCambio` solo registra si el cambio realmente se aplicó.

**Permisos.** Leer tareas exige `pedidos.ver` en la zona y categoría del pedido; cambiarlas, `pedidos.gestionar`. Para asignar, la persona tiene que estar confirmada (`activo`) en el equipo de la tarea, en la ciudad del pedido y dentro de `voluntarios.ver`; se valida de nuevo en el servidor. Los nombres de voluntarios solo se muestran con `voluntarios.ver`. Cada voluntario ve y responde solo sus participaciones vigentes de tareas abiertas, sin teléfono, nombre ni dirección de la familia. Las respuestas son `private, no-store`.

**Señales para reasignar.** Una tarea pide atención si no tiene personas, si alguien dijo que no puede después de la última asignación, o si una persona asignada se dio de baja o ya no está en el equipo. No se cambia nada solo: coordinación reemplaza o retira con motivo.

**Doble envío y conexión.** Crear usa un id generado en el navegador: reintentar no duplica. Asignar ignora duplicados. Responder dos veces lo mismo no falla. Las ediciones y cierres comparan la versión. Sin conexión, el formulario y el borrador (guardado en la pestaña) se conservan con «Volver a intentar».

**Reutilizar para actividades.** Agregar `actividad_id` (nullable, con FK a la futura tabla de actividades) a `tareas`, exigir que haya `pedido_id` o `actividad_id`, copiar zona y categoría de la actividad y usar `actividades.gestionar` en lugar de `pedidos.gestionar`. `tarea_asignaciones`, la auditoría, Mis tareas y los componentes `TareaEditor` / `TareaDetalle` no cambian; solo hace falta un endpoint como `/panel/pedidos/[id]/tareas` para actividades. La asistencia efectiva de la sesión 4 puede ser un estado más de la participación.

**Pendiente.** Avisar por WhatsApp o notificación a la persona asignada (hoy lo ve al abrir Mis tareas). Evidencias por tarea (no hay todavía un flujo privado de evidencias por pedido; Mis archivos es personal). Tareas desde actividades. Probar con cuentas reales de distintas zonas.

## Sesión 2 · Navegación y aportes de víveres

- [x] Barra flotante Ayudar, Donar, Pedir ayuda y Más. La lista sigue en el mapa. Las pantallas públicas usan el historial del navegador y ofrecen regreso al mapa. Mis tareas vuelve a Mi perfil desde el botón Volver. Donar consulta lugares activos por ciudad, tipo de lugar y necesidades publicadas. Confirmar la recepción con cada lugar antes de llevar víveres.
- [x] Permitir elegir zona, punto de recepción, producto, cantidad y unidad. Mostrar qué falta y cómo entregar. Permitir corregir o cancelar un aporte prometido.
- [x] Dar a coordinación una lista de aportes pendientes para confirmar la cantidad efectivamente recibida, incluso si fue parcial.

**Prueba de cierre.** Una persona ofrece diez paquetes de arroz y entrega seis. Quedan seis en inventario y cuatro pendientes hasta que se entreguen o cancelen.

## Sesión 3 · Evidencia y novedades

- [ ] En Pedir ayuda, dejar adjuntar fotos o videos, revisar y quitar adjuntos antes del envío. Mostrar progreso y reintentos. Con señal débil se debe poder enviar el pedido sin archivos y sin duplicarlo.
- [ ] Asociar la evidencia al pedido privado en R2. Permitir verla solo a coordinación autorizada para ese pedido. Mantener separados los archivos personales de Mi perfil.
- [ ] En cada evento o reclamo, mostrar la novedad más reciente y un historial con fecha, estado, descripción y fotos. Facilitar registrar qué cambió y qué sigue faltando.
- [ ] Diferenciar claramente una evidencia privada de una foto destinada al público. Proponer revisión antes de publicar, retirar metadatos de ubicación y evitar exponer caras, documentos o domicilios. Definir límites de video, retención y eliminación antes de habilitar la carga pública.

**Prueba de cierre.** Un pedido privado con video no aparece en el mapa ni en la caché pública. Una foto aprobada para una novedad aparece únicamente en la actividad correspondiente.

## Sesión 4 · Colaboradores por actividad

- [ ] Asociar personas a cada actividad y distinguir interés, confirmación y asistencia efectiva. El contador anónimo actual de «Voy a ir» solo expresa intención.
- [ ] Contar personas únicas por actividad aunque tengan varias tareas. Permitir cancelar y registrar asistencia desde coordinación.
- [ ] Mostrar en público solo cantidades agregadas. Reservar nombres y contactos para los roles autorizados.

**Prueba de cierre.** Si tres personas cubren cinco tareas y llegan dos, coordinación ve tres confirmadas y dos presentes. No se cuentan cinco colaboradores.

## Sesión 5 · Inventario por punto de acopio

- [x] Registrar entradas, reservas, entregas, traslados, pérdidas y ajustes por producto, unidad y depósito. Cada movimiento guarda responsable, fecha y motivo.
- [x] Calcular disponible como existencias físicas menos reservas. Impedir saldos negativos y movimientos duplicados por reintentos. Vincular cada entrega con el pedido que abastece.
- [x] Separar unidades incompatibles y registrar vencimientos cuando corresponda. Mostrar necesidades publicadas por zona y priorizar lotes próximos a vencer.
- [ ] Agregar entregas para actividades y metas cuantitativas para calcular faltantes automáticamente.

**Prueba de cierre.** De seis paquetes recibidos se reservan cuatro. Quedan dos disponibles. Al entregar los cuatro reservados, quedan dos físicos y dos disponibles. Reintentar la entrega conserva esos saldos.

## Ideas adicionales para evaluar

- **Relevo de turno.** Resumen de pendientes, bloqueos y próxima acción para quien toma la guardia.
- **Sugerencias de asignación.** Filtrar por tareas, disponibilidad, vehículo y radio de asistencia. Coordinación confirma a quién convocar.
- **Pedidos posiblemente repetidos.** Mostrar coincidencias a coordinación antes de duplicar una salida, sin fusionar automáticamente.
- **Necesidades cubiertas.** Avisar cuando una actividad ya tiene suficientes personas o víveres y sugerir otra cercana.

## Punto de partida técnico

La rama local `codex/google-voluntariado` incluye cambios de perfil, Google y archivos privados. Antes de depender de ellos, comprobar qué llegó a `main`, las migraciones 0006 y 0007 y el acceso real con Google. El bucket privado `kuarahy-archivos-privados` ya existe. La primera versión de Mis archivos admite imágenes y PDF personales. Los videos y los permisos por pedido o actividad siguen pendientes.
