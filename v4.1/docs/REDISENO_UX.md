# SIMA · Rediseño de interfaz y experiencia de uso

Alcance: solo la interfaz. La lógica de negocio, las llamadas a la API, los permisos por cargo, la base de datos y la
paleta de colores (grafito con ámbar en Desktop; claro de gestión en Web) se mantienen. El servidor sigue siendo quien
decide qué puede hacer cada persona: el menú solo muestra lo que el servidor permite, y ocultar algo en la interfaz no
reemplaza esa validación.

Prioridades: intuitivo > fácil de usar > claro > rápido > consistente > estético.

## 1. Problemas encontrados (capturas por rol antes del cambio)

| Problema | Dónde | Efecto |
|---|---|---|
| El inicio se llamaba como una sección («Mis OT electromecánicas» junto a «Órdenes de trabajo») | Menú Desktop | No queda claro cuál es la lista de trabajo |
| Grupos plegables, buscador repetido (barra lateral y superior) y «Accesos rápidos» que repetían secciones | Menú Desktop | Más elementos que leer y menos espacio para lo importante |
| Barra superior con turno, reloj, conexión, búsqueda y alertas al mismo nivel | Desktop | Ninguna señal dominaba; «¿dónde estoy?» era una miga de pan pequeña |
| «Qué hacer» con 3–4 botones que repetían el menú | Inicio Desktop | Cuatro caminos sin indicar cuál es el siguiente paso |
| «Cómo se mide mi trabajo» y «Mi jornada» en el inicio | Inicio Desktop | Información de referencia compitiendo con lo urgente |
| «Eventos por investigar» listaba eventos cerrados | Inicio de prevención | Dato contradictorio con el título |
| El supervisor no veía técnicos disponibles, trabajo en curso ni el calendario del día | Inicio de supervisión | Debía recorrer tres pantallas para asignar |
| La vista vacía de órdenes decía «Elija una orden» sin sugerir cuál | Órdenes de trabajo | Un paso más para empezar a trabajar |
| Cabeceras de pantalla con tamaños y estilos distintos | Pañol, seguimiento, calendario, charlas | Inconsistencia visual |
| Estados vacíos centrados verticalmente dejaban un hueco grande | Bloques del inicio | Parecía que faltaba contenido |
| Controles de 32 px y texto de 13,5 px | Desktop | Objetivos pequeños para uso en planta |
| El inicio web decía «Hola, nombre» sin decir qué trabajo se hace ahí | Inicio Web | No respondía «¿dónde estoy?» |

## 2. Decisiones

**Tres preguntas en cada pantalla.** La barra superior de Desktop muestra la **ubicación** (grupo, pantalla con su
icono, y el equipo u orden abierta), un botón **Volver** (al listado si hay un detalle abierto, o al inicio) y **Cómo
se usa**, que dice qué se puede hacer en la pantalla y sus pasos. Las guías están en `GUIA` (`terreno/src/roles.ts`) y
también explican la pantalla de acceso denegado.

**Menú por función.** «Inicio» va arriba y solo. Las secciones se agrupan en Mi trabajo, Planta, Turno y recursos y Mi
cuenta, sin grupos plegables. Los nombres dicen lo que se hace: «Calendario y asignación», «Seguimiento de OT»,
«Equipos de planta». **Reportar falla** y **Condición insegura** quedan fijas al pie del menú para todos los cargos
(prevención conserva «Seguridad y salud» en el menú porque es su pantalla de trabajo).

**Inicio ordenado por importancia.** Encabezado con el nombre del trabajo del cargo y hasta tres acciones (la primera
destacada) → resumen de cifras del rol (cada cifra lleva a donde se actúa) → «Lo urgente ahora» → «Su trabajo de hoy».
«Mi jornada» y «Cómo se mide mi trabajo» se movieron a **Mi cargo**.

**Experiencias por rol** (no un panel con permisos distintos):

- **Técnico:** cifras de OT asignadas, urgentes, en ejecución y por liberar, y equipos en falla. **Su siguiente tarea**
  muestra la OT a atender (la que está en ejecución o la más urgente), la instrucción del paso según su estado y los
  botones «Comenzar / Continuar la orden» y «Ver equipo y manuales». Le siguen las habilitaciones, las asignadas y
  disponibles de su especialidad, los equipos que requieren atención, las últimas notificaciones y el stock crítico.
- **Supervisión y jefatura de mantenimiento:** cifras de equipos produciendo, OT sin técnico, intervenciones en curso,
  equipos por liberar y técnicos disponibles. Bloques de equipos por liberar, **técnicos disponibles ahora** (en turno y
  sin OT en ejecución), **trabajo en curso**, carga de la cuadrilla, **calendario de hoy** y equipos que requieren
  atención.
- **Prevención:** eventos por investigar, en investigación, accidentes y cierres de 30 días; la lista de eventos por
  investigar muestra solo los abiertos.
- **Web (RRHH, gerencia, administración, producción, calidad, logística, comercial):** el título del inicio dice el
  trabajo del perfil («Personas», «Gestión de planta»…) y debajo van sus tareas principales como accesos directos
  (solo las pantallas que el servidor le permite). La barra superior muestra la ubicación y un botón para volver desde
  un detalle.

**Siguiente paso en Órdenes de trabajo.** Sin orden abierta, la pantalla propone la orden en ejecución de la persona o
la más urgente de la lista, con el botón «Abrir OT-…».

**Accesibilidad y legibilidad.** Controles de 36 px en Desktop (40 px en filas), texto base de 14 px, títulos de
pantalla de 22 px, nombres accesibles en todos los botones de icono (Volver, Cómo se usa, aviso de fallas), la guía se
cierra con Esc y todo es navegable con teclado. Estados vacíos neutros y alineados arriba.

## 3. Archivos

- `terreno/src/roles.ts`: grupos por función, nombres de sección y guías por pantalla.
- `terreno/src/shell.tsx`: barra lateral, barra superior (ubicación, volver, guía), barra de estado.
- `terreno/src/App.tsx`: ubicación y acciones fijas.
- `terreno/src/pantallas/Rol.tsx`: inicio por rol, resumen, siguiente tarea, técnicos disponibles, trabajo en curso,
  calendario de hoy, equipos que requieren atención y últimas notificaciones.
- `terreno/src/pantallas/bloques.tsx`: estado vacío, eventos SST abiertos primero, instrumentos sin desborde.
- `terreno/src/pantallas/Mantenimiento.tsx`: siguiente paso sugerido.
- `terreno/src/pantallas/Resto.tsx`: Mi cargo con la jornada y los indicadores.
- `web/components/Shell.tsx` y `web/components/inicio.tsx`: ubicación e inicio por perfil.
- `paquetes/ui/src/tema.css`: título de pantalla de 22 px.

## 4. Verificación

Resultados de la ejecución del rediseño (stack local: API .NET 8 con PostgreSQL 16, Desktop con Vite y Web con
`next start`):

- Tipos (`npm run tipos`: web, plc-sim y terreno): sin errores.
- Compilación: `build:terreno`, `build:plc` y `build:web` correctos.
- Pruebas de la API (`npm run api:pruebas`): 62 de 62.
- Interacción en Desktop (Playwright, 32 comprobaciones, todas correctas): título y resumen del técnico, guía que se
  abre y se cierra con Esc, cifra que navega, siguiente paso en órdenes, «Abrir OT», ubicación con el detalle, Volver a
  la lista y al inicio, botón de la siguiente tarea, pantalla sin permiso, Reportar falla y Condición insegura del pie,
  buscador `Ctrl K`, teclado, contraer menú, menú de perfil, Mi cargo con jornada e indicadores, bloques del
  supervisor, cifra «sin técnico» que abre Calendario y asignación, prevención sin eventos cerrados, y 1024 px sin
  desplazamiento horizontal; sin errores de consola en técnico, supervisor y prevención.
- Interacción en Web (12 comprobaciones, todas correctas): título del inicio y tareas principales de RRHH, gerencia y
  jefatura de calidad, navegación desde las tareas y ubicación correcta, sin errores de página.
- Revisión automática de pantallas (11 cargos a 1366×768 y 4 a 1920×1080, 146 pantallas): sin errores de consola, sin
  llamadas fallidas a la API, sin botones sin nombre y sin desplazamiento horizontal de página. Encontró dos desbordes
  de contenido: la lista de instrumentos (dos columnas en una tarjeta angosta), corregida y confirmada en la segunda
  ejecución, y la columna de órdenes de trabajo (4 px por un margen negativo de la lista), corregida y confirmada a
  1366×768 y 1920×1080 con la misma regla de la revisión.
- Durante la verificación se corrigieron además: el nombre accesible del botón Volver, del botón «Cómo se usa» y del
  aviso de equipos en falla cuando se muestran solo con icono.

## 5. Pendiente

- Las pantallas internas grandes (Calendario, Pañol, Explorador, flujo de OT) conservan su estructura; recibieron la
  cabecera, los tamaños y los nombres nuevos, pero no se rediseñaron por dentro.
- La guía «Cómo se usa» es texto fijo por pantalla; no se adapta todavía al estado de cada registro.
- Web mantiene su menú completo por capacidades; agrupar por perfil como en Desktop queda para una siguiente iteración.
