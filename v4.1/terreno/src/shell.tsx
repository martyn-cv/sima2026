import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft, Bell, ChevronDown, CircleHelp, ChevronRight, CircleAlert, Cpu, CornerDownLeft, Factory, HardHat, LogOut, Moon, PanelLeftClose, PanelLeftOpen,
  RefreshCw, Search, Server, ShieldCheck, Sun, TriangleAlert, UserCheck, WifiOff, Wrench, X, XOctagon, type LucideIcon,
} from "lucide-react";
import type { NotificacionSima } from "@sima/cliente";
import { Avatar, Boton, Insignia, PanelNotificaciones, TIEMPO, CURVA, cx, defEstado } from "@sima/ui";
import { api, baseUrl } from "./lib/api";
import { useAuth } from "./lib/auth";
import { usePlanta } from "./lib/planta";
import { usePendientes, vaciar } from "./lib/offline";
import { ir } from "./ruta";
import { SECCIONES, experienciaDe, seccionesDe, tiene, type Seccion } from "./roles";

export const VERSION = "4.1.1";

// ------------------------------------------------------------------------------------------------ marca
export function Logo({ tam = 28 }: { tam?: number }) {
  return (
    <span className="grid shrink-0 place-items-center rounded-md bg-acento font-display font-semibold text-sobre-negro" style={{ width: tam, height: tam, fontSize: tam * 0.56 }} aria-hidden>
      <svg viewBox="0 0 24 24" width={tam * 0.62} height={tam * 0.62}><path d="M4 7h11a3 3 0 0 1 0 6H9a3 3 0 0 0 0 6h11" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /></svg>
    </span>
  );
}

// ------------------------------------------------------------------------------------------------ turnos
/** Horario de cada turno (supuesto documentado en docs/DISENO.md: la planta trabaja A, B y N rotativos, y D diurno). */
export const TURNOS: Record<string, string> = { A: "Turno A · 06:00–14:00", B: "Turno B · 14:00–22:00", N: "Turno N · 22:00–06:00", D: "Diurno · 08:00–17:30" };

// ------------------------------------------------------------------------------------------------ notificaciones
export const hace = (iso: string | number) => { const m = Math.round((Date.now() - +new Date(iso)) / 60000); return m < 1 ? "recién" : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} d`; };

export function useNotificaciones() {
  return useQuery({ queryKey: ["notificaciones"], queryFn: () => api.get<{ noLeidas: number; items: NotificacionSima[] }>("/api/notificaciones"), refetchInterval: 60_000 });
}

function CentroNotificaciones({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  const qc = useQueryClient();
  const { data } = useNotificaciones();
  const { alertas } = usePlanta();
  const leer = useMutation({ mutationFn: (id: number) => api.post(`/api/notificaciones/${id}/leida`), onSuccess: () => qc.invalidateQueries({ queryKey: ["notificaciones"] }) });
  const todas = useMutation({ mutationFn: () => api.post("/api/notificaciones/leidas"), onSuccess: () => qc.invalidateQueries({ queryKey: ["notificaciones"] }) });
  return (
    <PanelNotificaciones abierto={abierto} onCerrar={onCerrar} items={data?.items ?? []} noLeidas={data?.noLeidas ?? 0} vivo={alertas} alLeer={(id) => leer.mutate(id)} alLeerTodas={() => todas.mutate()} alIr={ir} />
  );
}

// ------------------------------------------------------------------------------------------------ buscador global (Ctrl K)
interface Resultado { id: string; grupo: string; titulo: string; detalle?: string; icono: LucideIcon; ir: () => void }
function Buscador({ abierto, onCerrar, rutas }: { abierto: boolean; onCerrar: () => void; rutas: Record<Seccion, string> }) {
  const { usuario } = useAuth();
  const { equipos } = usePlanta();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const ordenes = useQuery({ queryKey: ["ordenes"], queryFn: () => api.get<{ id: number; codigo: string; titulo: string; equipo: string; estado: string }[]>("/api/ordenes"), enabled: abierto && tiene(usuario, "ordenes.ver") });
  useEffect(() => { if (abierto) { setQ(""); setSel(0); } }, [abierto]);
  const resultados = useMemo<Resultado[]>(() => {
    const t = q.trim().toLowerCase();
    const r: Resultado[] = [];
    const exp = experienciaDe(usuario);
    for (const s of seccionesDe(usuario)) {
      const titulo = s === "inicio" ? exp.inicio : SECCIONES[s].titulo;
      if (!t || titulo.toLowerCase().includes(t)) r.push({ id: `s${s}`, grupo: "Pantallas", titulo, icono: ChevronRight, ir: () => ir(rutas[s]) });
    }
    if (t) {
      for (const e of equipos.filter((e) => `${e.codigo} ${e.nombre} ${e.tipo}`.toLowerCase().includes(t)).slice(0, 6))
        r.push({ id: `e${e.codigo}`, grupo: "Equipos", titulo: `${e.codigo} · ${e.nombre}`, detalle: defEstado(e.estado).etiqueta, icono: Factory, ir: () => ir(`/explorador?equipo=${e.codigo}`) });
      for (const o of (ordenes.data ?? []).filter((o) => `${o.codigo} ${o.titulo} ${o.equipo}`.toLowerCase().includes(t)).slice(0, 6))
        r.push({ id: `o${o.id}`, grupo: "Órdenes de trabajo", titulo: `${o.codigo} · ${o.titulo}`, detalle: o.equipo, icono: Wrench, ir: () => ir(`/mantenimiento?orden=${o.id}`) });
    }
    return r.slice(0, 14);
  }, [q, usuario, equipos, ordenes.data, rutas]);
  useEffect(() => setSel(0), [q]);
  if (!abierto) return null;
  const elegir = (x?: Resultado) => { if (x) { x.ir(); onCerrar(); } };
  return (
    <div className="fixed inset-0 z-50 grid place-items-start justify-center pt-[12vh]">
      <motion.div className="absolute inset-0 bg-[#05080c]/60" initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={onCerrar} />
      <motion.div role="dialog" aria-label="Buscar" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: TIEMPO.componente, ease: CURVA }}
        className="relative w-[min(620px,92vw)] overflow-hidden rounded-lg border border-linea bg-papel shadow-[var(--s-sombra-flotante)]">
        <div className="flex items-center gap-2 border-b border-linea-suave px-3">
          <Search className="size-4 text-gris" />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar pantallas, equipos u órdenes de trabajo"
            onKeyDown={(e) => { if (e.key === "Escape") onCerrar(); if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(s + 1, resultados.length - 1)); } if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); } if (e.key === "Enter") elegir(resultados[sel]); }}
            className="h-11 flex-1 bg-transparent text-[14px] outline-none placeholder:text-apagado" aria-label="Buscar" />
          <kbd className="rounded border border-linea px-1.5 py-0.5 text-[10.5px] text-gris">Esc</kbd>
        </div>
        <ul className="max-h-[50vh] overflow-y-auto p-1.5">
          {resultados.length === 0 && <li className="px-3 py-8 text-center text-[13px] text-gris">Sin resultados para «{q}».</li>}
          {resultados.map((x, i) => (
            <li key={x.id}>
              {(i === 0 || resultados[i - 1].grupo !== x.grupo) && <p className="t-etiqueta px-2.5 pb-1 pt-2">{x.grupo}</p>}
              <button onMouseEnter={() => setSel(i)} onClick={() => elegir(x)} className={cx("flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[13px]", i === sel ? "bg-papel-2 text-negro" : "text-carbon")}>
                <x.icono className="size-4 text-gris" />
                <span className="min-w-0 flex-1 truncate">{x.titulo}</span>
                {x.detalle && <span className="text-[11.5px] text-gris">{x.detalle}</span>}
                {i === sel && <CornerDownLeft className="size-3.5 text-gris" />}
              </button>
            </li>
          ))}
        </ul>
      </motion.div>
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ barra lateral
const ANCHO_MIN = 208, ANCHO_DEF = 248, ANCHO_MAX = 360;
export interface ItemNav { s: Seccion; r: string; t: string; i: LucideIcon; g: string; n?: number; critico?: boolean }
/** Acciones de reporte que cualquier pantalla necesita a mano: van fijas al pie del menú, no mezcladas con las secciones. */
export interface AccionesFijas { reportar: boolean }

function EnlaceNav({ n, activo, plegada }: { n: ItemNav; activo: boolean; plegada: boolean }) {
  return (
    <a href={`#${n.r}`} aria-current={activo ? "page" : undefined} title={plegada ? n.t : undefined}
      className={cx("relative flex h-9 items-center gap-3 rounded-md text-[13.5px] font-medium transition-colors duration-[140ms]", plegada ? "justify-center px-0" : "px-3", activo ? "bg-papel text-negro" : "text-carbon hover:bg-papel/60 hover:text-negro")}>
      {activo && <motion.span layoutId="barra-activa" className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-acento" transition={{ duration: TIEMPO.componente, ease: CURVA }} />}
      <n.i className={cx("size-[18px] shrink-0", activo ? "text-acento" : "text-gris")} strokeWidth={1.9} />
      {!plegada && <span className="min-w-0 flex-1 truncate">{n.t}</span>}
      {!plegada && n.n != null && n.n > 0 && <Insignia n={n.n} tono={n.critico ? "rojo" : "neutro"} />}
      {plegada && n.n != null && n.n > 0 && <span className={cx("absolute right-2 top-1.5 size-2 rounded-full", n.critico ? "bg-rojo" : "bg-acento")} />}
    </a>
  );
}

function BarraLateral({ nav, activa, plegada, alPlegar, fijas }: { nav: ItemNav[]; activa: (r: string) => boolean; plegada: boolean; alPlegar: () => void; fijas: AccionesFijas }) {
  const { usuario } = useAuth();
  // ancho ajustable arrastrando el borde (se recuerda en este equipo); doble clic vuelve al ancho por defecto
  const [ancho, setAncho] = useState(() => { try { return Math.min(ANCHO_MAX, Math.max(ANCHO_MIN, Number(localStorage.getItem("sima.lateral.ancho")) || ANCHO_DEF)); } catch { return ANCHO_DEF; } });
  const [arrastrando, setArrastrando] = useState(false);
  useEffect(() => { try { localStorage.setItem("sima.lateral.ancho", String(ancho)); } catch { /* sin almacenamiento */ } }, [ancho]);
  const empezar = (e: React.PointerEvent) => {
    e.preventDefault(); setArrastrando(true);
    const x0 = e.clientX, a0 = ancho;
    const mover = (ev: PointerEvent) => setAncho(Math.min(ANCHO_MAX, Math.max(ANCHO_MIN, a0 + ev.clientX - x0)));
    const fin = () => { setArrastrando(false); window.removeEventListener("pointermove", mover); window.removeEventListener("pointerup", fin); };
    window.addEventListener("pointermove", mover); window.addEventListener("pointerup", fin);
  };
  const inicio = nav.find((n) => n.s === "inicio");
  const resto = nav.filter((n) => n.s !== "inicio");
  const grupos = [...new Set(resto.map((n) => n.g))];
  const accion = (r: string, t: string, I: LucideIcon, tono: string) => (
    <a href={`#${r}`} title={plegada ? t : undefined} aria-current={activa(r) ? "page" : undefined}
      className={cx("flex h-9 items-center gap-2.5 rounded-md border text-[13px] font-semibold transition-colors duration-[140ms]", plegada ? "justify-center px-0" : "px-3",
        activa(r) ? "border-acento bg-acento-claro text-negro" : "border-linea-suave text-carbon hover:border-linea hover:bg-papel/60 hover:text-negro")}>
      <I className="size-4 shrink-0" style={{ color: tono }} />{!plegada && <span className="truncate">{t}</span>}
    </a>
  );
  return (
    <motion.aside animate={{ width: plegada ? 60 : ancho }} transition={arrastrando ? { duration: 0 } : { duration: TIEMPO.componente, ease: CURVA }} className="relative flex shrink-0 flex-col overflow-hidden border-r border-linea-suave bg-fondo-2" aria-label="Navegación">
      {!plegada && <div role="separator" aria-orientation="vertical" aria-label="Ajustar el ancho del menú" aria-valuemin={ANCHO_MIN} aria-valuemax={ANCHO_MAX} aria-valuenow={ancho} tabIndex={0} title="Arrastre para ajustar el ancho · doble clic para restablecer"
        onPointerDown={empezar} onDoubleClick={() => setAncho(ANCHO_DEF)} onKeyDown={(e) => { if (e.key === "ArrowLeft") setAncho((a) => Math.max(ANCHO_MIN, a - 16)); if (e.key === "ArrowRight") setAncho((a) => Math.min(ANCHO_MAX, a + 16)); }}
        className={cx("absolute inset-y-0 right-0 z-10 w-1.5 cursor-col-resize transition-colors duration-150 hover:bg-acento/40 focus-visible:bg-acento/60 focus-visible:outline-none", arrastrando && "bg-acento/60")} />}
      <a href="#/" className={cx("flex h-14 shrink-0 items-center gap-2.5 border-b border-linea-suave", plegada ? "justify-center px-0" : "px-4")} aria-label="SIMA Desktop · ir a mi inicio">
        <Logo />
        {!plegada && <div className="min-w-0"><p className="text-[14px] font-semibold leading-tight">SIMA Desktop</p><p className="truncate text-[11.5px] text-gris" title={usuario?.familia}>{usuario?.familia ?? "Manufacturas Andina"}</p></div>}
      </a>
      <nav className="min-h-0 flex-1 overflow-y-auto px-2.5 py-3" aria-label="Secciones">
        {inicio && <EnlaceNav n={inicio} activo={activa(inicio.r)} plegada={plegada} />}
        {grupos.map((g) => (
          <div key={g} className="mt-4">
            {!plegada ? <p className="t-etiqueta px-3 pb-1.5">{g}</p> : <div className="mx-2 mb-2 h-px bg-linea-suave" />}
            <div className="grid gap-0.5">{resto.filter((n) => n.g === g).map((n) => <EnlaceNav key={n.r} n={n} activo={activa(n.r)} plegada={plegada} />)}</div>
          </div>
        ))}
      </nav>
      <div className="grid shrink-0 gap-1.5 border-t border-linea-suave px-2.5 py-3" aria-label="Reportar">
        {!plegada && <p className="t-etiqueta px-1 pb-0.5">¿Vio algo anormal?</p>}
        {fijas.reportar && accion("/reportar", "Reportar falla", TriangleAlert, "var(--s-ambar)")}
        {accion("/seguridad", "Condición insegura", HardHat, "var(--s-ambar)")}
      </div>
      <button onClick={alPlegar} aria-label={plegada ? "Expandir menú" : "Contraer menú"} title={plegada ? "Expandir menú" : "Contraer menú"}
        className={cx("flex h-10 shrink-0 cursor-pointer items-center gap-2 border-t border-linea-suave text-[12.5px] text-gris hover:text-negro", plegada ? "justify-center" : "px-4")}>
        {plegada ? <PanelLeftOpen className="size-4" /> : <><PanelLeftClose className="size-4" />Contraer menú</>}
      </button>
    </motion.aside>
  );
}

// ------------------------------------------------------------------------------------------------ barra superior
function Reloj() {
  const [ahora, setAhora] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setAhora(new Date()), 15_000); return () => clearInterval(t); }, []);
  return <time dateTime={ahora.toISOString()} className="num" title={ahora.toLocaleString("es-CL")}>{ahora.toLocaleDateString("es-CL", { day: "numeric", month: "short" })} · {ahora.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", hour12: false })}</time>;
}

function MenuPerfil() {
  const { usuario, salir } = useAuth();
  const [abierto, setAbierto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const [claro, setClaro] = useState(() => document.documentElement.dataset.tema === "claro");
  useEffect(() => { const f = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setAbierto(false); }; document.addEventListener("mousedown", f); return () => document.removeEventListener("mousedown", f); }, []);
  const alternarTema = () => { const n = !claro; setClaro(n); if (n) document.documentElement.dataset.tema = "claro"; else delete document.documentElement.dataset.tema; try { localStorage.setItem("sima.tema.desktop", n ? "claro" : "noche"); } catch { /* sin almacenamiento */ } };
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setAbierto(!abierto)} aria-expanded={abierto} aria-label="Perfil" className="flex h-10 cursor-pointer items-center gap-2 rounded-md px-1.5 hover:bg-papel">
        <Avatar nombre={usuario?.nombre ?? "?"} tam={28} />
        <span className="hidden text-left leading-tight xl:block"><span className="block max-w-[150px] truncate text-[12.5px] font-semibold">{usuario?.nombre.split(" ").slice(0, 2).join(" ")}</span><span className="block text-[11px] text-gris">{(TURNOS[usuario?.turno ?? ""] ?? `Turno ${usuario?.turno}`).split(" · ")[0]}</span></span>
        <ChevronDown className="size-3.5 text-gris" />
      </button>
      <AnimatePresence>
        {abierto && (
          <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: TIEMPO.micro }}
            className="absolute right-0 top-12 z-40 w-72 rounded-md border border-linea bg-papel p-1.5 shadow-[var(--s-sombra-flotante)]">
            <div className="flex items-center gap-2.5 border-b border-linea-suave px-2.5 pb-2.5 pt-1.5">
              <Avatar nombre={usuario?.nombre ?? "?"} tam={34} />
              <div className="min-w-0"><p className="truncate text-[13px] font-semibold">{usuario?.nombre}</p><p className="truncate text-[11.5px] text-gris">{usuario?.cargo}</p></div>
            </div>
            <div className="grid gap-1 px-2.5 py-2 text-[12px] text-gris">
              <span>{TURNOS[usuario?.turno ?? ""] ?? `Turno ${usuario?.turno}`}</span>
              <span className="flex items-center gap-1.5"><ShieldCheck className="size-3.5" />Acceso: SIMA Desktop{usuario?.plataformas?.web ? " y SIMA Web" : ""}</span>
            </div>
            <button onClick={alternarTema} className="flex w-full cursor-pointer items-center gap-2 rounded px-2.5 py-2 text-[12.5px] hover:bg-papel-2">{claro ? <Moon className="size-3.5" /> : <Sun className="size-3.5" />}{claro ? "Tema oscuro" : "Tema claro"}</button>
            <button onClick={() => { ir("/cargo"); setAbierto(false); }} className="flex w-full cursor-pointer items-center gap-2 rounded px-2.5 py-2 text-[12.5px] hover:bg-papel-2"><UserCheck className="size-3.5" />Mi cargo y habilitaciones</button>
            <button onClick={() => salir()} className="flex w-full cursor-pointer items-center gap-2 rounded px-2.5 py-2 text-[12.5px] text-rojo hover:bg-rojo-claro"><LogOut className="size-3.5" />Cerrar sesión</button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** «Cómo se usa esta pantalla»: qué se puede hacer aquí y los pasos, sin salir de la pantalla. */
function Guia({ guia, titulo }: { guia?: { aqui: string; pasos: string[] }; titulo: string }) {
  const [abierto, setAbierto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!abierto) return;
    const f = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setAbierto(false); };
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setAbierto(false); };
    document.addEventListener("mousedown", f); document.addEventListener("keydown", k);
    return () => { document.removeEventListener("mousedown", f); document.removeEventListener("keydown", k); };
  }, [abierto]);
  if (!guia) return null;
  return (
    <div ref={ref} className="relative shrink-0">
      <button onClick={() => setAbierto(!abierto)} aria-expanded={abierto} aria-haspopup="dialog" aria-label="Cómo se usa esta pantalla" className={cx("flex h-8 cursor-pointer items-center gap-1.5 rounded-md px-2 text-[12.5px] font-medium transition-colors", abierto ? "bg-papel text-negro" : "text-gris hover:bg-papel hover:text-negro")}>
        <CircleHelp className="size-4" /><span className="hidden xl:inline">Cómo se usa</span>
      </button>
      <AnimatePresence>
        {abierto && (
          <motion.div role="dialog" aria-label={`Cómo se usa: ${titulo}`} initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: TIEMPO.micro }}
            className="absolute left-0 top-10 z-40 w-[340px] rounded-lg border border-linea bg-papel p-4 shadow-[var(--s-sombra-flotante)]">
            <p className="t-etiqueta">Qué puede hacer aquí</p>
            <p className="mt-1 text-[13.5px] text-negro">{guia.aqui}</p>
            <p className="t-etiqueta mt-3">Pasos</p>
            <ol className="mt-1.5 grid gap-2">
              {guia.pasos.map((p, i) => <li key={i} className="flex gap-2.5 text-[13px] text-carbon"><span className="num grid size-5 shrink-0 place-items-center rounded-full bg-acento-claro text-[11px] font-semibold text-acento">{i + 1}</span>{p}</li>)}
            </ol>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export interface Ubicacion { grupo: string; titulo: string; icono: LucideIcon; detalle?: string; volver?: { r: string; t: string }; guia?: { aqui: string; pasos: string[] } }

function BarraSuperior({ ubicacion, abrirBuscador, abrirNotificaciones }: { ubicacion: Ubicacion; abrirBuscador: () => void; abrirNotificaciones: () => void }) {
  const { conexion, equipos } = usePlanta();
  const { data } = useNotificaciones();
  const fallas = equipos.filter((e) => defEstado(e.estado).critico).length;
  const I = ubicacion.icono;
  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-linea-suave bg-fondo-2 px-4">
      {ubicacion.volver && (
        <button onClick={() => ir(ubicacion.volver!.r)} aria-label={`Volver a ${ubicacion.volver.t}`} className="flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-linea-suave px-2.5 text-[12.5px] font-medium text-carbon hover:border-linea hover:text-negro" title={`Volver a ${ubicacion.volver.t}`}>
          <ArrowLeft className="size-4" /><span className="hidden lg:inline">{ubicacion.volver.t}</span>
        </button>
      )}
      {/* dónde estoy: sección actual con su icono, y el detalle abierto si lo hay */}
      <nav aria-label="Ubicación" className="flex min-w-0 shrink items-center gap-2 whitespace-nowrap pl-1">
        <span className="grid size-8 shrink-0 place-items-center rounded-md bg-acento-claro text-acento"><I className="size-4" /></span>
        <span className="min-w-0 leading-tight">
          <span className="block text-[11px] font-medium uppercase tracking-wider text-gris">{ubicacion.grupo}</span>
          <span className="flex min-w-0 items-center gap-1.5 text-[14px] font-semibold text-negro">
            <span className="truncate">{ubicacion.titulo}</span>
            {ubicacion.detalle && <><ChevronRight className="size-3.5 shrink-0 text-apagado" /><span className="t-dato truncate text-carbon">{ubicacion.detalle}</span></>}
          </span>
        </span>
      </nav>
      <Guia guia={ubicacion.guia} titulo={ubicacion.titulo} />
      <button onClick={abrirBuscador} className="ml-auto hidden h-9 min-w-[180px] max-w-[340px] flex-1 cursor-pointer items-center gap-2 rounded-md border border-linea-suave bg-chapa px-3 text-[13px] text-gris hover:border-linea md:flex" aria-label="Buscar (Ctrl K)">
        <Search className="size-4 shrink-0" /><span className="flex-1 truncate text-left">Buscar equipo, orden o pantalla</span><kbd className="rounded border border-linea px-1 text-[10px]">Ctrl K</kbd>
      </button>
      <div className="ml-auto flex shrink-0 items-center gap-1.5 whitespace-nowrap md:ml-2">
        <button onClick={abrirBuscador} aria-label="Buscar" className="grid size-9 cursor-pointer place-items-center rounded-md text-gris hover:bg-papel hover:text-negro md:hidden"><Search className="size-4" /></button>
        {fallas > 0 && (
          <button onClick={() => ir("/alertas")} aria-label={`${fallas} ${fallas === 1 ? "equipo en falla" : "equipos en falla"}: ver alertas`} className="flex h-8 cursor-pointer items-center gap-1.5 rounded-md bg-rojo-claro px-2.5 text-[12.5px] font-semibold text-rojo" title="Equipos en falla o bloqueados por seguridad">
            <CircleAlert className="size-4" />{fallas}<span className="hidden lg:inline"> {fallas === 1 ? "equipo en falla" : "equipos en falla"}</span>
          </button>
        )}
        {conexion !== "conectado" && (
          <span role="status" className={cx("flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[12.5px] font-medium", conexion === "reconectando" ? "bg-ambar-claro text-ambar" : "bg-rojo-claro text-rojo")}>
            <WifiOff className="size-4" />{conexion === "reconectando" ? "Reconectando" : "Sin conexión en vivo"}
          </span>
        )}
        <button onClick={abrirNotificaciones} aria-label={`Notificaciones${data?.noLeidas ? `, ${data.noLeidas} sin leer` : ""}`} className="relative grid size-9 cursor-pointer place-items-center rounded-md text-gris hover:bg-papel hover:text-negro">
          <Bell className="size-[18px]" />
          {(data?.noLeidas ?? 0) > 0 && <Insignia n={data!.noLeidas} className="absolute -right-0.5 -top-0.5" />}
        </button>
        <MenuPerfil />
      </div>
    </header>
  );
}

// ------------------------------------------------------------------------------------------------ barra de estado
function BarraEstado() {
  const { conexion, ultimoDato, plcEstado, equipos } = usePlanta();
  const pendientes = usePendientes();
  const salud = useQuery({ queryKey: ["salud-barra"], queryFn: async () => { const r = await fetch(`${baseUrl()}/salud`); if (!r.ok) throw new Error(); return r.json(); }, refetchInterval: 30_000, retry: 0 });
  const [, forzar] = useState(0);
  useEffect(() => { const t = setInterval(() => forzar((n) => n + 1), 10_000); return () => clearInterval(t); }, []);
  const plcs = Object.values(plcEstado);
  const enMarcha = plcs.filter((e) => e === "run").length;
  const simulada = equipos.length > 0 && equipos.every((e) => (e as { simulado?: boolean }).simulado !== false);
  const seg = ultimoDato ? Math.round((Date.now() - ultimoDato) / 1000) : null;
  return (
    <footer className="flex h-7 shrink-0 items-center gap-4 border-t border-linea-suave bg-fondo-2 px-4 text-[11.5px] text-gris" aria-label="Estado del sistema">
      <span className="flex items-center gap-1.5"><Server className={cx("size-3", salud.isError ? "text-rojo" : "text-verde")} />Servidor {salud.isError ? "sin respuesta" : "en línea"}</span>
      <button onClick={() => void vaciar()} className={cx("flex cursor-pointer items-center gap-1.5", pendientes > 0 && "text-ambar")} title="Envíos guardados en este equipo">
        <RefreshCw className="size-3" />{pendientes > 0 ? `${pendientes} por sincronizar` : "Sincronizado"}
      </button>
      {seg != null && <span className={cx(seg > 60 && conexion === "conectado" && "text-ambar")}>Último dato {seg < 5 ? "recién" : `hace ${seg < 60 ? `${seg} s` : `${Math.round(seg / 60)} min`}`}</span>}
      {plcs.length > 0 && <span className="flex items-center gap-1.5"><Cpu className="size-3" />{enMarcha}/{plcs.length} PLC en marcha{simulada && <span className="trama-sim rounded px-1 text-info">planta simulada</span>}</span>}
      <span className="ml-auto flex items-center gap-4"><Reloj /><span>SIMA Desktop {VERSION}</span></span>
    </footer>
  );
}

// ------------------------------------------------------------------------------------------------ estación (marco completo)
export function Estacion({ nav, activa, ubicacion, fijas, rutas, children }: { nav: ItemNav[]; activa: (r: string) => boolean; ubicacion: Ubicacion; fijas: AccionesFijas; rutas: Record<Seccion, string>; children: ReactNode }) {
  const { critica, descartarCritica } = usePlanta();
  const [plegada, setPlegada] = useState(() => { try { return localStorage.getItem("sima.lateral") === "plegada"; } catch { return false; } });
  const [buscar, setBuscar] = useState(false);
  const [notif, setNotif] = useState(false);
  useEffect(() => { try { localStorage.setItem("sima.lateral", plegada ? "plegada" : "abierta"); } catch { /* sin almacenamiento */ } }, [plegada]);
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setBuscar((b) => !b); } };
    window.addEventListener("keydown", f); return () => window.removeEventListener("keydown", f);
  }, []);
  return (
    <div className="flex h-dvh flex-col">
      <div className="flex min-h-0 flex-1">
        <BarraLateral nav={nav} activa={activa} plegada={plegada} alPlegar={() => setPlegada(!plegada)} fijas={fijas} />
        <div className="flex min-w-0 flex-1 flex-col">
          <BarraSuperior ubicacion={ubicacion} abrirBuscador={() => setBuscar(true)} abrirNotificaciones={() => setNotif(true)} />
          {critica && (
            // las alertas críticas se muestran de inmediato, sin animación de entrada
            <div role="alert" className="flex shrink-0 items-center gap-3 border-b border-rojo/40 bg-rojo-claro px-4 py-2 text-[13px] text-rojo">
              <XOctagon className="size-4 shrink-0" /><span className="min-w-0 flex-1 truncate font-semibold">{critica.texto}</span>
              {critica.destino && <Boton tam="s" variante="contorno" onClick={() => { ir(critica.destino!); descartarCritica(); }}>Ver</Boton>}
              <button aria-label="Descartar alerta" onClick={descartarCritica} className="cursor-pointer"><X className="size-4" /></button>
            </div>
          )}
          <main className="min-h-0 flex-1 overflow-y-auto bg-chapa">{children}</main>
        </div>
      </div>
      <BarraEstado />
      <Buscador abierto={buscar} onCerrar={() => setBuscar(false)} rutas={rutas} />
      <CentroNotificaciones abierto={notif} onCerrar={() => setNotif(false)} />
    </div>
  );
}
