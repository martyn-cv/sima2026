using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Sima.Api.Datos;
using Sima.Api.Dominio;
using Sima.Api.Servicios;

namespace Sima.Api.Tests;

/// <summary>Mejoras de la Evaluación Final Transversal: PBI-07 (HU4, alerta de OT sin avance) y PBI-09 (HU3, costo por equipo).</summary>
[Collection("api")]
public class PruebasMejoras(Fabrica f)
{
    static async Task<JsonElement> Json(HttpResponseMessage r) => await r.Content.ReadFromJsonAsync<JsonElement>();

    [Fact]
    public async Task Pbi07_OtCriticaSinAvanceAlertaASupervisionUnaVezYSeReiniciaConUnAvance()
    {
        var tec = await f.Entrar("tecnico", "Tecnico2026", "app");
        var sup = await f.Entrar("supervisor.mantenimiento", "Supervmant2026", "app");
        string critico, comun;
        using (var db0 = f.NuevaBd())
        {
            critico = await db0.Equipos.Where(e => e.Criticidad == "alta").Select(e => e.Codigo).FirstAsync();
            comun = await db0.Equipos.Where(e => e.Criticidad != "alta").Select(e => e.Codigo).FirstAsync();
        }
        var ot = (await Json(await tec.PostAsJsonAsync("/api/ordenes", new { equipo = critico, titulo = "Fuga en el circuito de enfriamiento", prioridad = "alta" }))).GetProperty("id").GetInt32();
        var otComun = (await Json(await tec.PostAsJsonAsync("/api/ordenes", new { equipo = comun, titulo = "Revisar ruido leve", prioridad = "media" }))).GetProperty("id").GetInt32();
        var codigo = $"OT-{ot:0000}";

        using var scope = f.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SimaDb>();
        var hub = scope.ServiceProvider.GetRequiredService<IHubContext<PlantaHub>>();
        var t0 = (await db.Ordenes.AsNoTracking().FirstAsync(o => o.Id == ot)).Creada;

        // antes del umbral no hay alerta; la OT de un equipo no crítico y prioridad media nunca se vigila
        Assert.DoesNotContain(await Inactividad.RevisarAsync(db, hub, t0.AddHours(3)), x => x.Id == ot);
        var aLas5 = await Inactividad.RevisarAsync(db, hub, t0.AddHours(5));
        var alerta = Assert.Single(aLas5, x => x.Id == ot);
        Assert.Equal(critico, alerta.Equipo);
        Assert.True(alerta.Horas >= 5);
        Assert.DoesNotContain(await Inactividad.CalcularAsync(db, t0.AddHours(50)), x => x.Id == otComun);

        // supervisión recibe la alerta con la OT, el equipo y el tiempo sin avance (criterio 3)
        var notif = (await f.Leer(sup, "/api/notificaciones")).GetProperty("items").EnumerateArray().Select(n => n.GetProperty("texto").GetString()!).ToList();
        var texto = Assert.Single(notif, t => t.Contains(codigo) && t.StartsWith(Inactividad.Prefijo));
        Assert.Contains(critico, texto);
        Assert.Contains("5 h", texto);

        // no se repite mientras no haya un avance nuevo
        Assert.DoesNotContain(await Inactividad.RevisarAsync(db, hub, t0.AddHours(6)), x => x.Id == ot);

        // un avance reinicia el contador (criterio 4): 2 h después no alerta, 4,5 h después sí
        db.ComentariosOrden.Add(new ComentarioOrden { OrdenId = ot, Tipo = "avance", Texto = "Se reemplazó la manguera; falta la prueba de presión.", AutorId = "x", AutorNombre = "Prueba", Fecha = t0.AddHours(6) });
        await db.SaveChangesAsync();
        Assert.DoesNotContain(await Inactividad.RevisarAsync(db, hub, t0.AddHours(8)), x => x.Id == ot);
        Assert.Contains(await Inactividad.RevisarAsync(db, hub, t0.AddHours(10.5)), x => x.Id == ot);

        // la consulta es solo para quien asigna o aprueba órdenes
        Assert.Equal(HttpStatusCode.OK, (await sup.GetAsync("/api/mantenimiento/sin-avance")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await tec.GetAsync("/api/mantenimiento/sin-avance")).StatusCode);
    }

    [Fact]
    public async Task Pbi09_ConsumoPorEquipoSumaLoUsadoMenosLoDevueltoConSuCosto()
    {
        var tec = await f.Entrar("tecnico", "Tecnico2026", "app");
        var panol = await f.Entrar("panol", "Panol2026", "app");
        var hoy = DateOnly.FromDateTime(DateTime.Now);
        var url = $"/api/panol/consumo?desde={hoy.AddDays(-1):yyyy-MM-dd}&hasta={hoy.AddDays(1):yyyy-MM-dd}";
        static (long costo, int unidades) De(JsonElement c, string eq)
        {
            var fila = c.GetProperty("equipos").EnumerateArray().FirstOrDefault(e => e.GetProperty("equipo").GetString() == eq);
            return fila.ValueKind == JsonValueKind.Undefined ? (0, 0) : (fila.GetProperty("costo").GetInt64(), fila.GetProperty("unidades").GetInt32());
        }
        var antes = De(await f.Leer(panol, url), "PH-01");

        var ot = (await Json(await tec.PostAsJsonAsync("/api/ordenes", new { equipo = "PH-01", titulo = "Cambio de sello del cilindro", prioridad = "media" }))).GetProperty("id").GetInt32();
        var ficha = await f.Leer(tec, "/api/equipos/PH-01");
        var compatibles = ficha.GetProperty("repuestos").EnumerateArray().Select(r => r.GetProperty("id").GetInt32()).ToHashSet();
        var rep = (await f.Leer(panol, "/api/panol/resumen")).GetProperty("repuestos").EnumerateArray().First(r => compatibles.Contains(r.GetProperty("id").GetInt32()) && r.GetProperty("disponible").GetInt32() >= 3);
        var repId = rep.GetProperty("id").GetInt32();
        int costoUnitario;
        using (var db = f.NuevaBd()) costoUnitario = (await db.Repuestos.FindAsync(repId))!.CostoUnitario;

        // se piden 3, se usan 2 y se devuelve 1: el consumo del equipo debe subir en 2 unidades
        var sol = (await Json(await tec.PostAsJsonAsync("/api/panol/solicitudes", new { tipo = "repuesto", itemId = repId, cantidad = 3, ordenId = ot, motivo = "Cambio de sello" }))).GetProperty("id").GetInt32();
        Assert.True((await panol.PostAsJsonAsync($"/api/panol/solicitudes/{sol}/revisar", new { aprobar = true, vigenciaHoras = 8 })).IsSuccessStatusCode);
        Assert.True((await panol.PostAsync($"/api/panol/solicitudes/{sol}/entregar", null)).IsSuccessStatusCode);
        Assert.True((await tec.PostAsJsonAsync($"/api/panol/solicitudes/{sol}/cerrar", new { usada = 2, devuelta = 1 })).IsSuccessStatusCode);

        var despues = await f.Leer(panol, url);
        var (costo, unidades) = De(despues, "PH-01");
        Assert.Equal(antes.unidades + 2, unidades);
        Assert.Equal(antes.costo + 2L * costoUnitario, costo);
        var fila = despues.GetProperty("equipos").EnumerateArray().First(e => e.GetProperty("equipo").GetString() == "PH-01");
        var linea = fila.GetProperty("repuestos").EnumerateArray().First(r => r.GetProperty("id").GetInt32() == repId);
        Assert.Equal(costoUnitario, linea.GetProperty("costoUnitario").GetInt32());
        Assert.Equal(despues.GetProperty("total").GetInt64(), despues.GetProperty("equipos").EnumerateArray().Sum(e => e.GetProperty("costo").GetInt64()));

        // validaciones del rango
        Assert.Equal(HttpStatusCode.BadRequest, (await panol.GetAsync($"/api/panol/consumo?desde={hoy:yyyy-MM-dd}&hasta={hoy.AddDays(-3):yyyy-MM-dd}")).StatusCode);
    }
}
