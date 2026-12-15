# SIMA · Sistema de diseño e interfaz (4.1.1 · rediseño de experiencia)

Este documento explica cómo está construida la interfaz de SIMA Desktop, SIMA Web y SIMA PLC Simulator después del
rediseño: los tokens, los componentes comunes, cómo se diferencian las plataformas, cómo se muestran los estados de los
equipos y los datos simulados, y qué queda pendiente. Todo lo descrito está en el código; las rutas se indican en cada
sección.

## 1. Principios

- **Responder tres preguntas en cada inicio:** qué requiere mi atención, qué tengo que hacer y qué está pasando. Nada de
  tableros genéricos: cada bloque viene de un dato real de la persona o de la planta.
- **Un dato simulado nunca se confunde con uno real.** Todo lo que viene de la planta simulada lleva la trama diagonal
  (`.trama-sim`) y el distintivo `MarcaSimulado`. Lo que no tiene fuente dice «Sin datos» en vez de un número de relleno.
- **El color nunca va solo.** Cada estado se muestra con icono y texto además del color (daltonismo y pantallas de planta).
- **Ocultar un botón no es seguridad.** La interfaz ofrece lo que corresponde al cargo, pero cada acción la valida el
  servidor (capacidad, separación de funciones, plataforma) y queda en la auditoría.
- **Movimiento funcional, sin adornos.** Sin rebotes, sin brillos de neón, sin gradientes decorativos ni animaciones
  infinitas que no comuniquen algo. Las alertas críticas aparecen sin animación de entrada.

## 2. Tokens (`paquetes/ui/src/tema.css`)

Un solo archivo define colores, tipografías, radios, sombras y tiempos para las tres aplicaciones. Los nombres heredados
(`papel`, `chapa`, `negro`…) se conservaron como alias de los tokens nuevos para no romper componentes.

| Rol | Oscuro (Desktop, por defecto) | Claro (Web, por defecto) |
|---|---|---|
| Fondo principal | `#0D1117` | `#F3F5F8` |
| Barras de navegación | `#151B23` | `#FFFFFF` |
| Paneles | `#1C2632` | `#FFFFFF` |
| Superficies elevadas | `#253342` | `#F6F8FA` |
| Bordes | `#303D4B` | `#D5DCE4` |
| Marca y acción principal | `#F59E0B` (hover `#FBBF24`) | `#B45309` (ámbar oscuro, contraste AA sobre blanco) |
| Texto principal / secundario / deshabilitado | `#F1F5F9` / `#94A3B8` / `#64748B` | `#0F172A` / `#526075` / `#94A3B8` |

Colores semánticos (mismos significados en ambas variantes): operativo `#22C55E`, falla `#EF4444`, advertencia `#EAB308`,
mantenimiento `#3B82F6`, detenido `#64748B`, diagnóstico `#A78BFA`, información `#38BDF8`. En el tema claro se usan
tonos más oscuros de la misma familia para mantener el contraste.

- **Tipografías:** Inter (interfaz), IBM Plex Sans (cifras y KPI, clase `t-kpi`), JetBrains Mono (códigos, tags y valores
  técnicos, clase `t-dato`). Se empaquetan con `@fontsource`, así funcionan sin internet (planta y `.exe`).
- **Jerarquía:** `t-pantalla` (20/28, título de pantalla), `t-seccion` (14/20), `t-etiqueta` (11, mayúsculas espaciadas),
  `t-kpi`, `t-dato`.
- **Radios contenidos:** la escala de Tailwind se redefinió (`rounded-md` 4 px, `rounded-lg`/`xl` 6 px, `2xl` 8 px).
- **Espaciado:** múltiplos de 4 y 8. Alto de control 36 px en la web y 32 px en Desktop (más denso).
- **Movimiento:** micro 140 ms, componentes 200 ms, pantallas 280 ms, paneles 340 ms, curva `cubic-bezier(.2,.7,.2,1)`.
  Con «reducir movimiento» del sistema operativo, las animaciones se desactivan (`prefers-reduced-motion` y
  `MotionConfig reducedMotion="user"`).

## 3. Componentes comunes (`paquetes/ui/src`)

`ui.tsx`: `Boton` (acento, secundario, contorno, texto, peligro; tamaños s/m/l; modo icono; estado cargando), `Campo`,
`Entrada`, `Seleccion`, `AreaTexto`, `Interruptor`, `Encabezado`, `Tarjeta`, `Seccion`, `Pestanas`, `Tabla` (encabezado
fijo, orden, búsqueda, paginación, selección múltiple, columnas configurables), `Dialogo`, `Confirmar` (con motivo
obligatorio cuando la acción lo exige), `Cajon`, avisos (`useAviso`), `Kpi` (nombre, valor, unidad, meta, tendencia,
actualizado, simulado, enlace al detalle), `EstadoVista` (cargando, vacío, sin resultados, error, sin permiso, sesión
expirada, sin conexión, datos desactualizados, mantenimiento, éxito, sincronización pendiente), `Esqueleto`,
`EstadoEquipo`, `defEstado`, `MarcaSimulado`.

Componentes nuevos de esta iteración:

- `notificaciones.tsx` · `PanelNotificaciones`: centro de notificaciones con dos vistas (para mí, guardadas en el
  servidor; y actividad en vivo de la planta), filtro por categoría (críticas, advertencias, tareas, solicitudes,
  aprobaciones, información), origen, referencia, fecha y estado de lectura. Lo usan Desktop y Web.
- `liberacion.tsx` · `LiberacionOrden`: la liberación por etapas de una OT (técnica, seguridad, calidad, producción) con
  quién firmó, cargo, plataforma y fecha, la firma que le toca a la persona, pruebas y rechazos. Lo usan Desktop y Web.

### Estados de equipo

`defEstado(estado)` devuelve etiqueta, etiqueta corta, color, tono, icono y si el equipo produce (`marcha`) o requiere
atención inmediata (`critico`). Acepta también el vocabulario anterior de los dispositivos (`operando`, `alarma`,
`detenido`, `en_mantencion`) para que el simulador y los `.exe` antiguos sigan funcionando.

| Estado | Icono | Color | ¿Produce? | ¿Crítico? |
|---|---|---|---|---|
| Operativo | círculo con check | verde | sí | no |
| Operativo con observaciones | triángulo | ámbar | sí | no |
| Falla detectada | octógono | rojo | no | sí |
| Fuera de servicio | círculo tachado | gris | no | no |
| Bloqueado por seguridad | candado | rojo | no | sí |
| En diagnóstico | estetoscopio | violeta | no | no |
| En mantenimiento | llave | azul | no | no |
| En pruebas | matraz | azul | no | no |
| Pendiente de liberación | reloj | ámbar | no | no |
| Liberado para producción | check | gris | no | no |

## 4. SIMA Desktop: estación de trabajo de planta (`terreno/src`)

Tema oscuro por defecto (se puede cambiar a claro desde el perfil), mayor densidad, pensado para 1366×768 o más.

Rediseño de experiencia (detalle y decisiones en `docs/REDISENO_UX.md`): cada pantalla responde **¿dónde
estoy?** (ubicación en la barra superior), **¿qué puedo hacer aquí?** (guía «Cómo se usa») y **¿cuál es el siguiente
paso?** (botón destacado o bloque «Su siguiente tarea»).

- **Barra lateral** (`shell.tsx`): logo (vuelve al inicio), «Inicio» arriba y solo, y las secciones del cargo agrupadas
  por función (Mi trabajo, Planta, Turno y recursos, Mi cuenta) sin grupos plegables; entradas de 36 px con indicador de
  pantalla activa y contadores de pendientes. Al pie, fijas para todos: **Reportar falla** (si el cargo puede crear
  órdenes) y **Condición insegura**. Se contrae (se recuerda en el equipo) y el ancho se ajusta arrastrando el borde
  (208–360 px, doble clic restablece, flechas del teclado).
- **Barra superior:** botón **Volver** (a la lista si hay un detalle abierto, o al inicio), **ubicación** (grupo,
  pantalla con su icono y el equipo u orden abierta), **Cómo se usa** (qué se puede hacer y pasos, se cierra con Esc),
  buscador `Ctrl K`, aviso de equipos en falla, aviso de conexión (solo si se pierde), notificaciones y perfil (nombre,
  turno, tema, mi cargo, cerrar sesión).
- **Franja de alerta crítica:** las alarmas críticas y los avisos críticos dirigidos a la persona aparecen de inmediato
  bajo la barra superior, con enlace al equipo.
- **Barra de estado:** servidor, sincronización de la cola sin conexión, antigüedad del último dato, PLC en marcha y
  marca de planta simulada, fecha y hora, versión.
- **Inicio por cargo** (`pantallas/Rol.tsx`), ordenado por importancia: encabezado con el nombre del inicio del cargo y
  hasta tres acciones (la primera destacada); **resumen** de cifras del rol, cada una lleva a donde se actúa;
  **Lo urgente ahora** (equipos críticos, firmas, aprobaciones, OT asignadas, habilitaciones, notificaciones
  importantes, envíos sin sincronizar); **Su trabajo de hoy** (bloques del cargo). «Mi jornada» y «Cómo se mide mi
  trabajo» pasaron a **Mi cargo**.
  - Técnico: OT asignadas, urgentes, en ejecución, por liberar y equipos en falla; **Su siguiente tarea** (la OT a
    atender con la instrucción del paso y los botones para abrirla o ver el equipo y sus manuales), habilitaciones,
    asignadas y disponibles de su especialidad, equipos que requieren atención, últimas notificaciones y stock crítico.
  - Supervisión y jefatura de mantenimiento: equipos produciendo, OT sin técnico, intervenciones en curso, equipos por
    liberar y técnicos disponibles; equipos por liberar, **técnicos disponibles ahora**, **trabajo en curso**, carga de
    la cuadrilla, **calendario de hoy**, equipos que requieren atención y habilitaciones del equipo.
  - Prevención: eventos por investigar, en investigación, accidentes y cierres de 30 días; «Eventos por investigar»
    muestra solo los abiertos.
- **Equipos de planta** (`pantallas/Explorador.tsx`, antes «Explorador de planta»): árbol de áreas y líneas, y un **mapa SVG** de cada línea con los
  controladores, la red, las máquinas (pictograma por tipo), sus sensores (puntos de color con su valor al pasar el
  ratón) y la cinta que las une (se anima solo si el equipo de origen produce). Distingue dato en vivo de PLC físico,
  planta simulada (trama) y sin conexión (borde discontinuo, «sin datos»). Es una vista de consulta: no envía órdenes.
- **Ficha de máquina:** vistas según el perfil (operador: ficha, variables, manuales, historial; automatización empieza
  por el PLC; pañol por repuestos; mantenimiento ve todo), ficha técnica y componentes (marcadas como de demostración),
  historial de estados con quién, cargo, plataforma y fecha, y acciones con confirmación y motivo obligatorio: bloquear
  por seguridad, levantar bloqueo, sacar de servicio, devolver al servicio y poner en marcha.
- **Órdenes de trabajo** (`pantallas/Mantenimiento.tsx`): revisar → bloqueo LOTO → diagnóstico → intervención → pruebas y
  liberación. El paso de pruebas registra cada prueba (conforme o no) y exige que la última sea conforme para pedir la
  liberación; se marca si la intervención afecta la seguridad o la calidad (agrega esas firmas). Lo escrito se guarda
  como borrador en el equipo y se avisa antes de cerrar la ventana con trabajo sin registrar.
- **Calendario y asignación** (`pantallas/Calendario.tsx`): calendario semanal, por técnico (día), mensual y de
  carga; arrastrar una orden desde «Por programar» abre la asignación (responsable con turno, LOTO y horas,
  colaboradores, horario, duración, fecha límite, prioridad, especialidad, instrucciones, herramientas, repuestos
  compatibles, procedimientos, resultados y pruebas) con disponibilidad revisada en vivo; mover o estirar un bloque
  reprograma (el servidor revisa cruces y sugiere horarios). Colores: correctivo, preventivo, en ejecución, completado,
  capacitación y «ocupado» (otra área, sin detalle).
- **Tarea asignada y bitácora** (`pantallas/Bitacora.tsx`): el técnico ve lo que dejó la jefatura y confirma la
  recepción; la bitácora jefe–técnico (avance, problema, ayuda, recursos, tiempo, revisión) queda en la orden y avisa.
- **Seguimiento de OT** (`pantallas/Seguimiento.tsx`): órdenes sin asignar, sin confirmar, atrasadas, en
  ejecución, por liberar, preventivas y cerradas, con acciones en la fila; avisos de técnicos, equipos detenidos y fallas
  recurrentes.
- **Pañol** (`pantallas/PanolV2.tsx`): físico, reservado y disponible; solicitudes con revisión, reserva con vigencia,
  entrega, uso y devolución; bitácora de solo agregar por ítem; entrega de turno.
- **Charlas y capacitaciones** (`pantallas/Capacitaciones.tsx`, prevención) y **Mi agenda** (todos): convocatoria con
  revisión de la agenda de cada persona, respuesta del convocado, asistencia y certificación por separado.
- **Ingreso** (`App.tsx`): identidad de la estación de planta, estado del servidor, mostrar clave, aviso de Bloq Mayús,
  recuperación por Soporte TI, cuentas de demostración marcadas como datos simulados y filtrables, versión.

## 5. SIMA Web: gestión (`web/`)

Tema claro por defecto (se puede cambiar a oscuro), identidad de gestión, distinta de la estación de planta.

- Marco sobrio (`components/Shell.tsx`): menú por capacidades con «Inicio» arriba y solo, **ubicación** en la barra
  superior (grupo y pantalla, con botón para volver cuando se está en un detalle), resumen de planta (pantallas anchas),
  centro de notificaciones compartido.
- **Inicio por perfil** (`components/inicio.tsx`): el título dice el trabajo del perfil (Personas, Gestión de planta,
  Administración de planta, Producción, Calidad, Despachos) y debajo van sus tareas principales como accesos directos
  (solo las pantallas que el servidor le permite); luego la bandeja de firmas y los módulos del perfil.
- Ingreso propio (`app/login/page.tsx`) con las mismas garantías que Desktop y la indicación de que la operación en
  terreno se hace en SIMA Desktop.
- **Cuentas de acceso:** autorización y revocación por plataforma, con motivo obligatorio; muestra quién autorizó, cuándo
  y por qué, y el último ingreso por plataforma.
- **Registro de accesos** (nuevo): ingresos correctos, claves incorrectas, bloqueos, cuentas cerradas o suspendidas e
  intentos sin autorización de plataforma.
- **Auditoría:** cargo, plataforma, valor anterior y nuevo, motivo y búsqueda.
- **Mantenimiento e inicio:** bandeja «Requieren su firma o aprobación» con las liberaciones; la jefatura de calidad
  firma desde la web aunque su cargo no vea órdenes de trabajo (el servidor le muestra solo la orden que espera su firma).
- **Contratos:** indicadores compactos que filtran (vigentes, vencen en 30 y en 31–60 días, vencidos por regularizar,
  terminados), tabla con búsqueda, filtros, orden, paginación, columnas configurables y exportación CSV, y ficha
  lateral con el contrato actual, el historial, el estado de la cuenta y las acciones de regularización. Los sueldos
  solo llegan a quien tiene permiso de remuneraciones o de edición de contratos (lo decide el servidor).

## 6. Supuestos de diseño

- **Turnos:** A 06:00–14:00, B 14:00–22:00, N 22:00–06:00 y D diurno 08:00–17:30 (`TURNOS` en `terreno/src/shell.tsx`).
  Si la planta usa otros horarios, se cambian ahí.
- **Firmante técnico:** además de supervisión y jefatura de mantenimiento, un técnico con la habilitación «Responsable de
  mantenimiento de turno» vigente puede firmar la liberación técnica (lo verifica el servidor).
- Las fichas técnicas y los componentes de las 15 máquinas son **de demostración** y se muestran así.

## 7. Verificación

- Pruebas de la API: 62 de 62 (incluye los escenarios de aceptación A–F y H; ver `docs/PERFECCIONAMIENTO.md`).
- Tipos: `terreno`, `web` y `plc-sim` sin errores.
- Navegador (Playwright, 1366×768 en Desktop y 1440×900 en Web): ocho cargos de Desktop sin errores de consola; flujo
  completo técnico → firma técnica → seguridad → producción → puesta en marcha; jefatura de calidad firmando desde la web;
  técnico rechazado en la web por falta de autorización de plataforma; Personas en cuentas, plataformas, accesos y
  auditoría.
- Ejecutables de Windows: GitHub Actions (`.github/workflows/v41-ejecutables.yml`) compila `SIMA-Desktop.exe` y
  `SIMA-PLC-Simulator.exe` en cada cambio de las aplicaciones.

## 8. Pendiente

- Tablas: columnas redimensionables y virtualización para listas muy largas (hoy hay paginación y columnas configurables).
- Formularios por pasos con autocompletado en la web (altas de trabajadores y contratos ya validan en el servidor).
- Módulo de habilitaciones completo (catálogo por cargo, máquina, instalación y área; documentos; validación técnica;
  renovaciones) y bloqueo de tareas por habilitación más allá de LOTO y responsable de turno.
- Pedidos comerciales, órdenes de producción vinculadas, solicitudes de compra y de repuestos, órdenes de compra y de
  despacho como entidades separadas, preparadas para un ERP.
- Mapa de planta completo (todas las áreas en un plano) y conectores OPC UA, MQTT y Modbus reales (hoy la arquitectura
  está preparada y se usa la planta simulada).
