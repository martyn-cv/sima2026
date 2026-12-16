import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { Boton, Campo, Entrada, Esqueleto, EstadoVista } from "@sima/ui";
import { api } from "../lib/api";

interface Linea { id: number; codigo: string; nombre: string; cantidad: number; costoUnitario: number; costo: number; ordenes: number }
interface Fila { equipo: string; nombre: string; ordenes: number; unidades: number; costo: number; repuestos: Linea[] }
interface Respuesta { desde: string; hasta: string; total: number; unidades: number; equipos: Fila[] }

const clp = (n: number) => n.toLocaleString("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 });
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** HU3 · criterio 5 (PBI-09): repuestos, cantidades y costo total por máquina en un rango de fechas, sin consolidación manual. */
export function ConsumoPorEquipo() {
  const hoy = new Date();
  const [desde, setDesde] = useState(ymd(new Date(hoy.getFullYear(), hoy.getMonth(), 1)));
  const [hasta, setHasta] = useState(ymd(hoy));
  const q = useQuery({ queryKey: ["panol", "consumo", desde, hasta], queryFn: () => api.get<Respuesta>(`/api/panol/consumo?desde=${desde}&hasta=${hasta}`), enabled: !!desde && !!hasta });
  const exportar = () => {
    const filas = [["Equipo", "Nombre", "Repuesto", "Descripción", "Cantidad", "Costo unitario", "Costo"], ...(q.data?.equipos ?? []).flatMap((e) => e.repuestos.map((r) => [e.equipo, e.nombre, r.codigo, r.nombre, r.cantidad, r.costoUnitario, r.costo]))];
    const csv = filas.map((f) => f.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv" })); a.download = `consumo_por_equipo_${desde}_${hasta}.csv`; a.click();
  };
  return (
    <div className="grid gap-3 p-4">
      <div className="flex flex-wrap items-end gap-3">
        <Campo etiqueta="Desde" className="w-44"><Entrada type="date" value={desde} max={hasta} onChange={(e) => setDesde(e.target.value)} /></Campo>
        <Campo etiqueta="Hasta" className="w-44"><Entrada type="date" value={hasta} min={desde} onChange={(e) => setHasta(e.target.value)} /></Campo>
        {q.data && <p className="pb-2 text-[13.5px]">Total del período: <b className="num">{clp(q.data.total)}</b> · <span className="num">{q.data.unidades}</span> unidades en <span className="num">{q.data.equipos.length}</span> equipos</p>}
        <Boton variante="contorno" className="ml-auto" disabled={!q.data?.equipos.length} onClick={exportar}><Download className="size-4" />Exportar CSV</Boton>
      </div>
      <p className="text-[12.5px] text-gris">Lo retirado para cada orden menos lo devuelto, agrupado por la máquina de la orden, al costo unitario vigente del repuesto.</p>
      {q.isError ? <EstadoVista tipo="error" compacto texto={(q.error as Error).message} /> : !q.data ? <Esqueleto className="h-40" /> : q.data.equipos.length === 0 ? <EstadoVista tipo="vacio" compacto titulo="Sin consumo en el período" texto="No hay repuestos entregados para órdenes de trabajo entre esas fechas." /> : (
        <table className="w-full min-w-[760px] text-[13px]">
          <thead><tr className="border-b border-linea-suave text-left">{["Equipo", "Repuestos usados", "Órdenes", "Unidades", "Costo total"].map((h, i) => <th key={h} className={`t-etiqueta px-3 py-2 font-medium ${i > 1 ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
          <tbody>{q.data.equipos.map((e) => (
            <tr key={e.equipo} className="border-b border-linea-suave/70 align-top last:border-0">
              <td className="px-3 py-2.5"><span className="t-dato font-semibold">{e.equipo}</span><span className="block text-[12px] text-gris">{e.nombre}</span></td>
              <td className="px-3 py-2.5">{e.repuestos.map((r) => <p key={r.id} className="text-[12.5px]"><span className="t-dato text-gris">{r.codigo}</span> {r.nombre} · <span className="num">{r.cantidad} × {clp(r.costoUnitario)}</span></p>)}</td>
              <td className="num px-3 py-2.5 text-right">{e.ordenes}</td>
              <td className="num px-3 py-2.5 text-right">{e.unidades}</td>
              <td className="num px-3 py-2.5 text-right font-semibold">{clp(e.costo)}</td>
            </tr>))}</tbody>
        </table>
      )}
    </div>
  );
}
