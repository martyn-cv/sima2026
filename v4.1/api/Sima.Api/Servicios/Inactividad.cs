using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Sima.Api.Datos;
using Sima.Api.Dominio;

namespace Sima.Api.Servicios;

/// <summary>
/// HU4, criterios 3 y 4 (PBI-07): una OT abierta de un equipo crítico (o de prioridad crítica) que no registra avances
/// por 4 horas genera una alerta para supervisión y jefatura de mantenimiento, con la OT, el equipo y el tiempo sin
/// avance. Cualquier avance (recepción, entrada de bitácora o intervención) reinicia el contador, y la alerta no se repite
/// mientras no haya un avance nuevo. No agrega columnas: el último avance se calcula con los registros que ya existen.
/// </summary>
public static class Inactividad
{
    public static readonly TimeSpan Umbral = TimeSpan.FromHours(4);
    public const string Prefijo = "Sin avance";

    public record OtSinAvance(int Id, string Codigo, string Titulo, string Prioridad, string Estado, string Equipo, string EquipoNombre, string Criticidad,
        string? AsignadoAId, string? AsignadaPorId, DateTime UltimoAvance, double Horas);

    /// <summary>Un equipo es crítico si su criticidad es alta; una OT de prioridad crítica también se vigila.</summary>
    public static bool Vigilada(OrdenTrabajo o, string criticidadEquipo) => criticidadEquipo == "alta" || o.Prioridad == "critica";

    /// <summary>OT vigiladas que llevan al menos el umbral sin avance, de la más detenida a la menos.</summary>
    public static async Task<List<OtSinAvance>> CalcularAsync(SimaDb db, DateTime ahora, CancellationToken ct = default)
    {
        // «por_verificar» no cuenta: el técnico terminó y la orden espera la firma de liberación, que se vigila aparte
        var ots = await db.Ordenes.AsNoTracking().Where(o => o.Estado == "abierta" || o.Estado == "en_curso").ToListAsync(ct);
        var equipos = await db.Equipos.AsNoTracking().ToDictionaryAsync(e => e.Id, e => new { e.Codigo, e.Nombre, e.Criticidad }, ct);
        var vigiladas = ots.Where(o => equipos.TryGetValue(o.EquipoId, out var e) && Vigilada(o, e.Criticidad)).ToList();
        if (vigiladas.Count == 0) return new();
        var ids = vigiladas.Select(o => o.Id).ToList();
        var bitacora = await db.ComentariosOrden.AsNoTracking().Where(c => ids.Contains(c.OrdenId)).GroupBy(c => c.OrdenId)
            .Select(g => new { g.Key, ultima = g.Max(c => c.Fecha) }).ToDictionaryAsync(x => x.Key, x => x.ultima, ct);
        var intervenciones = await db.Intervenciones.AsNoTracking().Where(i => ids.Contains(i.OrdenId)).GroupBy(i => i.OrdenId)
            .Select(g => new { g.Key, ultima = g.Max(i => i.Registrada) }).ToDictionaryAsync(x => x.Key, x => x.ultima, ct);
        var lista = new List<OtSinAvance>();
        foreach (var o in vigiladas)
        {
            var ultimo = new[] { o.Creada, o.RecibidaEn ?? DateTime.MinValue, bitacora.GetValueOrDefault(o.Id, DateTime.MinValue), intervenciones.GetValueOrDefault(o.Id, DateTime.MinValue) }.Max();
            var sin = ahora - ultimo;
            if (sin < Umbral) continue;
            var e = equipos[o.EquipoId];
            lista.Add(new OtSinAvance(o.Id, o.Codigo, o.Titulo, o.Prioridad, o.Estado, e.Codigo, e.Nombre, e.Criticidad, o.AsignadoAId, o.AsignadaPorId, ultimo, Math.Round(sin.TotalHours, 1)));
        }
        return lista.OrderByDescending(x => x.Horas).ToList();
    }

    /// <summary>Texto de la alerta: la OT, el equipo y el tiempo sin avance (criterio 3).</summary>
    public static string Texto(OtSinAvance x) =>
        $"{Prefijo} hace {HorasTexto(x.Horas)}: {x.Codigo} · {x.Equipo} {x.EquipoNombre} — {x.Titulo}. Último registro: {Calendario.Texto(x.UltimoAvance)}.";

    static string HorasTexto(double h) => h < 48 ? $"{Math.Floor(h):0} h" : $"{Math.Floor(h / 24):0} d";

    /// <summary>
    /// Envía la alerta a supervisión y jefatura de mantenimiento (y a quien asignó la orden, si es otra persona) por cada
    /// OT que cruzó el umbral y todavía no fue alertada desde su último avance. Devuelve las OT alertadas en esta vuelta.
    /// </summary>
    public static async Task<List<OtSinAvance>> RevisarAsync(SimaDb db, IHubContext<PlantaHub> hub, DateTime ahora, CancellationToken ct = default)
    {
        var nuevas = new List<OtSinAvance>();
        foreach (var x in await CalcularAsync(db, ahora, ct))
        {
            // ya se avisó después del último avance: no se repite (un avance nuevo reinicia el contador y habilita otra alerta)
            var avisada = await db.Notificaciones.AsNoTracking().AnyAsync(n => n.Referencia == x.Codigo && n.Origen == "mantenimiento" && n.Texto.StartsWith(Prefijo) && n.Fecha > x.UltimoAvance, ct);
            if (avisada) continue;
            var texto = Texto(x);
            var destino = $"/mantenimiento?orden={x.Id}";
            await Avisos.ACargosAsync(db, hub, Avisos.Verificadores, texto, "advertencia", destino, "mantenimiento", x.Codigo);
            if (x.AsignadaPorId is { } jefe && !await db.Trabajadores.AsNoTracking().AnyAsync(t => t.Id == jefe && Avisos.Verificadores.Contains(t.CargoId), ct))
                await Avisos.AUsuarioAsync(db, hub, jefe, texto, "advertencia", destino, "mantenimiento", x.Codigo);
            nuevas.Add(x);
        }
        return nuevas;
    }
}

/// <summary>Revisa cada 5 minutos las OT críticas sin avance (se desactiva con Inactividad:Habilitada = false).</summary>
public class VigilanteInactividad(IServiceScopeFactory fabrica, IConfiguration cfg, ILogger<VigilanteInactividad> log) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        if (!cfg.GetValue("Inactividad:Habilitada", true)) return;
        await Task.Delay(TimeSpan.FromSeconds(20), ct);
        while (!ct.IsCancellationRequested)
        {
            try
            {
                using var scope = fabrica.CreateScope();
                var n = await Inactividad.RevisarAsync(scope.ServiceProvider.GetRequiredService<SimaDb>(), scope.ServiceProvider.GetRequiredService<IHubContext<PlantaHub>>(), DateTime.UtcNow, ct);
                if (n.Count > 0) log.LogInformation("Alertas de OT sin avance enviadas: {n}", n.Count);
            }
            catch (Exception ex) when (ex is not OperationCanceledException) { log.LogWarning(ex, "Vigilante de OT sin avance"); }
            await Task.Delay(TimeSpan.FromMinutes(5), ct);
        }
    }
}
