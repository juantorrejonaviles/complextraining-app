/*
 * MÉTRICAS DE READINESS
 * Cada registro cuenta como un día de la serie, por eso conviene apuntar
 * todos los días.
 *
 *   Readiness percibido  -> A tope 5, Bien 4, Normal 3, Flojito 2, Fatal 1
 *   Agudo (7 días)       -> media de los últimos 7 registros (incluido hoy)
 *   Basal (90 días)      -> media de los últimos 90 registros (incluido hoy)
 *   Diferencia           -> agudo - basal   (+ = mejor que tu normal)
 *   Delta (diario)       -> diferencia de hoy - diferencia de ayer (en la práctica,
 *                           cuánto ha cambiado el agudo de un día a otro). Es el
 *                           delta principal: ±0,2 normal, de −0,3 hacia abajo
 *                           bajada muy fuerte (ajustar la carga ya).
 *   Delta semanal        -> media de la diferencia de los últimos 7 registros
 *                           - media de la diferencia de los 7 anteriores
 */

const DELTA_NORMAL = 0.2;  // ± zona normal del delta diario
const DELTA_FUERTE = 0.3;  // a partir de aquí el cambio es muy rápido

const VALOR_PREDISPOSICION = { a_tope: 5, bien: 4, normal: 3, flojito: 2, fatal: 1 };

function media(lista) {
  return lista.reduce((s, x) => s + x, 0) / lista.length;
}

/* Devuelve una fila por registro, ordenadas de la más antigua a la más reciente. */
function calcularMetricas(registros) {
  const asc = [...registros].sort((a, b) => a.fecha.localeCompare(b.fecha));
  const valores = asc.map(r => VALOR_PREDISPOSICION[r.predisposicion]);

  const filas = asc.map((r, i) => {
    const agudo = media(valores.slice(Math.max(0, i - 6), i + 1));
    const basal = media(valores.slice(Math.max(0, i - 89), i + 1));
    return { fecha: r.fecha, valor: valores[i], agudo, basal, diferencia: agudo - basal };
  });

  filas.forEach((f, i) => {
    f.deltaDiario = i >= 1 ? f.diferencia - filas[i - 1].diferencia : null;
    f.deltaSemanal = i >= 13
      ? media(filas.slice(i - 6, i + 1).map(x => x.diferencia)) -
        media(filas.slice(i - 13, i - 6).map(x => x.diferencia))
      : null;
  });
  return filas;
}

/*
 * TENDENCIA:
 * combina dónde estás respecto a tu basal (agudo − basal) con hacia dónde vas
 * (delta diario: cuánto ha cambiado tu agudo desde ayer).
 * - Delta de −0,3 o menos: bajada muy fuerte, aviso aunque sigas por encima de tu normal.
 * - Por debajo de tu normal y delta positivo: te estás recuperando.
 */
function tendenciaReadiness(m) {
  if (!m || m.deltaDiario === null) return null;
  const delta = m.deltaDiario;
  if (delta <= -DELTA_FUERTE + 1e-9) {
    return { clase: 'alerta', titulo: 'Bajada muy fuerte: ajusta la carga ya', texto: m.diferencia >= 0
      ? 'Aunque sigues por encima de tu normal, tu semana ha caído mucho de un día para otro. Una bajada así suele venir de algo más que el entreno (sueño, estrés, un virus). Baja la carga estos días.'
      : 'Ya estabas por debajo de tu normal y hoy has caído mucho más. Baja la carga ya: menos días, sesiones más cortas o menos intensidad.' };
  }
  if (m.diferencia < 0) {
    return delta > 0
      ? { clase: 'recuperando', titulo: delta >= DELTA_FUERTE - 1e-9 ? 'Con fatiga, pero recuperándote rápido' : 'Con fatiga, pero recuperándote', texto: 'Estás por debajo de tu normal, pero vas a mejor: lo que haces te está dejando recuperar. Sigue así unos días más.' }
      : { clase: 'fatigando', titulo: 'Acumulando fatiga', texto: 'Estás por debajo de tu normal y sigues bajando. Baja la carga ya: menos días, sesiones más cortas o menos intensidad. Y si puedes, duerme más y quita estrés fuera de la bici.' };
  }
  if (delta >= 0) {
    return { clase: 'fresco', titulo: 'Recuperado y cada vez más fresco', texto: 'Estás por encima de tu normal y subiendo: tienes margen para meter carga.' };
  }
  return delta <= -DELTA_NORMAL + 1e-9
    ? { clase: 'aviso', titulo: 'Recuperado, pero con una bajada acusada', texto: 'Sigues por encima de tu normal, pero hoy has bajado bastante. Vigila los próximos días y, si sigue, baja la carga.' }
    : { clase: 'aviso', titulo: 'Recuperado, pero empezando a fatigarte', texto: 'Sigues por encima de tu normal, pero vas bajando un poco. Vigila los próximos días.' };
}

/*
 * PATRÓN DE 4 SEMANAS: si casi siempre estás por encima de tu zona normal, entrenas
 * por debajo de lo que puedes asimilar; si casi siempre estás por debajo, el
 * rendimiento acabará bajando. Mira los registros de los últimos 28 días.
 */
function patronSostenido(metricas, umbral) {
  if (!metricas || metricas.length < 42) return null; // basal aún poco fiable
  const fin = metricas[metricas.length - 1].fecha;
  const inicio = new Date(fin + 'T12:00:00Z');
  inicio.setUTCDate(inicio.getUTCDate() - 27);
  const desde = inicio.toISOString().slice(0, 10);
  const ventana = metricas.filter(m => m.fecha >= desde);
  if (ventana.length < 20) return null;
  const arriba = ventana.filter(m => m.diferencia >= umbral).length / ventana.length;
  const abajo = ventana.filter(m => m.diferencia <= -umbral).length / ventana.length;
  if (arriba >= 0.75) return { clase: 'fresco', titulo: 'Puedes entrenar más duro', texto: `En las últimas 4 semanas has estado casi siempre por encima de tu zona normal (${Math.round(arriba * 100)} % de los días). Estás asimilando bien: puedes subir la carga para seguir mejorando.` };
  if (abajo >= 0.75) return { clase: 'fatigando', titulo: 'Riesgo de que baje el rendimiento', texto: `En las últimas 4 semanas has estado casi siempre por debajo de tu zona normal (${Math.round(abajo * 100)} % de los días). Si sigues así el rendimiento bajará: quita carga (menos días, sesiones más cortas o menos intensidad) y, si puedes, duerme más y quita estrés hasta volver a tu zona.` };
  return null;
}

/*
 * AVISO TEMPRANO: el readiness es cómo te sientes antes de entrenar y las
 * sensaciones cómo te has sentido durante el entreno. Suelen ir parejos; si
 * varias veces las sensaciones salen claramente peor que el readiness, es un
 * indicador temprano de fatiga. (Regla concreta propuesta por Claude: 2 o más
 * de los últimos 7 registros con sensaciones 2 puntos o más por debajo.)
 */
function alertaSensaciones(registros) {
  const recientes = [...registros]
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
    .slice(0, 7)
    .filter(r => r.sensaciones);
  const desajustes = recientes.filter(r => r.sensaciones <= VALOR_PREDISPOSICION[r.predisposicion] - 2).length;
  return desajustes >= 2
    ? `En ${desajustes} de tus últimos entrenos las sensaciones han sido bastante peores que cómo te levantaste. Puede ser fatiga que aún no se ve en el readiness.`
    : null;
}

if (typeof module !== 'undefined') module.exports = { calcularMetricas, VALOR_PREDISPOSICION, tendenciaReadiness, alertaSensaciones, patronSostenido, DELTA_NORMAL, DELTA_FUERTE };
