/*
 * =====================================================================
 *  LÓGICA DE RECOMENDACIÓN: MATRIZ READINESS × RENDIMIENTO
 * =====================================================================
 *  Matriz de 9 cuadrantes:
 *
 *                      Readiness BAJO   NORMAL        ALTO
 *    Rendimiento AUMENTA     1          2             3
 *    Rendimiento ESTABLE     4          5             6
 *    Rendimiento EMPEORA     7          8             9
 *
 *  - Eje readiness: "agudo − basal" de js/metricas.js, comparado con
 *    UMBRAL_READINESS (por encima = alto, por debajo del negativo = bajo).
 *  - Eje rendimiento: el "estado de mejora" que apuntas cada día.
 *  - Las sensaciones de hoy mandan y ponen un tope:
 *      1 Fatal   -> como mucho algo ligero        (recuperación)
 *      2 Flojito -> como mucho mantenimiento      (fondo)
 *      3 Normal  -> mantenimiento o series, sin test ni algo máximo
 *      4-5       -> lo que toque
 *    Siempre se puede hacer menos de lo que marca el tope.
 *
 *  Umbral y entreno de cada cuadrante validados por Juan (16-12-2026).
 *  (El valor interno "sin_mejora" se muestra como "Empeorando".)
 *
 *    Entrada:
 *      hoy       -> { fecha, predisposicion, mejora, nota }
 *      historial -> registros anteriores, del más reciente al más antiguo
 *      metricas  -> { valor, agudo, basal, diferencia, deltaDiario,
 *                     deltaSemanal } de hoy (ver js/metricas.js)
 *      predisposicion: "a_tope" | "bien" | "normal" | "flojito" | "fatal"
 *      mejora:         "mejorando" | "estable" | "sin_mejora"
 *
 *    Salida:
 *      { tipo, titulo, detalle, cuadrante, cuadranteNombre, consejo, aviso }
 *      tipo: "descanso" | "recuperacion" | "fondo" | "tempo" | "series"
 * =====================================================================
 */

const RECOMENDACION_PROVISIONAL = false; // validada por Juan el 16-12-2026 (umbral ±0,3 y entreno por cuadrante)

const UMBRAL_READINESS = 0.3;   // ± sobre "agudo − basal"
const DIAS_MINIMOS_BASAL = 14;  // antes de esto el basal aún no es fiable

const ENTRENOS = {
  descanso: {
    titulo: 'Descanso',
    zona: 'Sin entrenar',
    objetivo: 'Recuperarte del todo cuando el cuerpo va muy cargado.',
    detalle: 'Hoy toca no entrenar. Lo mejor es no hacer nada especial: el cuerpo se recupera solo si no le añades estrés. Duerme lo que te pida y baja la carga mental.'
  },
  recuperacion: {
    titulo: 'Recuperación activa',
    zona: 'Zona 1–2 · 30–60 min',
    objetivo: 'Mover las piernas sin añadir fatiga para recuperar antes.',
    detalle: '30–60 min muy suave (zona 1–2), cadencia alta, sin apretar.'
  },
  fondo: {
    titulo: 'Fondo aeróbico',
    zona: 'Zona 2 · larga',
    objetivo: 'Construir y mantener la base aeróbica.',
    detalle: 'Salida larga y constante en zona 2. Come y bebe en ruta.'
  },
  tempo: {
    titulo: 'Tempo / umbral',
    zona: 'Zona 3–4 · bloques de 10–20 min',
    objetivo: 'Subir el ritmo que aguantas mucho tiempo.',
    detalle: 'Bloques de 10–20 min en zona 3–4 con recuperación entre ellos.'
  },
  fuerza_sup: {
    titulo: 'Fuerza superior',
    zona: 'Gimnasio · tren superior y core',
    objetivo: 'Mantener la fuerza de espalda, brazos y core para la postura y el control de la bici.',
    detalle: 'Ejercicios de tracción, empuje y core. Apenas cansa las piernas, así que no condiciona el entreno del día siguiente.'
  },
  fuerza_inf: {
    titulo: 'Fuerza inferior',
    zona: 'Gimnasio · piernas',
    objetivo: 'Ganar fuerza en las piernas: más potencia en cada pedalada y menos riesgo de lesión.',
    detalle: 'Sentadilla, peso muerto, zancadas, prensa… Deja las piernas cargadas: al día siguiente la app no te propone tempo ni series como entreno principal.'
  },
  series: {
    titulo: 'Series de intensidad',
    zona: 'Zona 5 · intervalos cortos',
    objetivo: 'Subir tu potencia máxima y la capacidad de cambiar de ritmo.',
    detalle: 'Dos variantes: extensivas (intervalos largos de VO2máx) e intensivas (cortos y explosivos).'
  },
  series_ext: {
    titulo: 'Series extensivas',
    zona: 'Zona 5 · intervalos de 3–6 min',
    objetivo: 'Subir tu VO2máx y tu capacidad de aguantar esfuerzos duros y largos.',
    detalle: 'Más volumen a algo menos de intensidad: por ejemplo 4–6 × 4 min en zona 5 con 3–4 min suaves entre ellas. La recuperación es incompleta.'
  },
  series_int: {
    titulo: 'Series intensivas',
    zona: 'Zona 6–7 · esfuerzos de 15 s a 1 min',
    objetivo: 'Afilar la potencia anaeróbica y la chispa para ataques, cambios de ritmo y sprints.',
    detalle: 'Poco volumen y máxima intensidad: por ejemplo 2 bloques de 6 × 30 s muy fuertes con recuperación completa (2–5 min). Necesitas llegar fresco.'
  }
};

/* Familia del entreno hecho: las dos variantes de series cuentan como series. */
const familia = t => (t === 'series_ext' || t === 'series_int') ? 'series' : t;

/*
 * VARIANTE DE SERIES (aprobada por Juan, 17-12-2026)
 * Intensivas: cerca de competir (fase Competición o cuadrante 3, tapering) y solo
 * si te levantas Bien o A tope. En cualquier otro caso, extensivas.
 */
function varianteSeries(hoy, cuadrante, fase) {
  const fresco = ['bien', 'a_tope'].includes(hoy.predisposicion);
  if ((fase === 'competicion' || cuadrante === 3) && fresco) {
    return { tipo: 'series_int', motivo: fase === 'competicion'
      ? 'Series intensivas: en fase Competición toca afilar la chispa con esfuerzos cortos y explosivos.'
      : 'Series intensivas: estás en forma y fresco (cuadrante 3), buen día para esfuerzos cortos y explosivos.' };
  }
  return { tipo: 'series_ext', motivo: !fresco
    ? 'Series extensivas: hoy te levantas normal, así que mejor intervalos largos sin llegar al máximo.'
    : `Series extensivas: ${fase === 'base' ? 'en fase Base' : fase === 'especifica' ? 'en fase Específica' : 'para construir'} lo que más rinde es el trabajo de VO2máx.` };
}

const ORDEN_INTENSIDAD = ['descanso', 'recuperacion', 'fondo', 'tempo', 'series'];

/* Qué significa cada cuadrante, qué hacer y qué entreno toca.
 * "alternativas": otros entrenos válidos en ese estado, para elegir según lo que
 * pida tu preparación. Respetan la lógica de recuperación: con readiness bajo
 * (cuadrantes 1, 4, 7) solo hay opciones igual o más suaves; nunca más duras. */
const CUADRANTES = {
  1: { nombre: 'Bloque de carga',            entreno: 'recuperacion', alternativas: ['descanso'],
       consejo: 'Rindes más pero estás cargado: entrenas más de lo que recuperas. Levanta el pie pronto para pasar al cuadrante 2.' },
  2: { nombre: 'Buena adaptación',           entreno: 'fondo', alternativas: ['tempo', 'recuperacion'],
       consejo: 'Es donde quieres estar la mayor parte del tiempo. Sigue así, sin pasarte.' },
  3: { nombre: 'Tapering, listo para competir', entreno: 'series', alternativas: ['tempo', 'fondo'],
       consejo: 'Estás fresco y rindiendo: ideal para competir o para un entreno de calidad. Si sigues entrenando poco, caerás al 6.' },
  4: { nombre: 'Mala respuesta / meseta',    entreno: 'recuperacion', alternativas: ['descanso'],
       consejo: 'Cansado y sin mejorar: baja la carga y cambia el tipo de estímulo para salir de la monotonía.' },
  5: { nombre: 'Mantenimiento',              entreno: 'tempo', alternativas: ['series', 'fondo'],
       consejo: 'Estás en tu nivel habitual. Si quieres mejorar, añade un estímulo nuevo de forma progresiva.' },
  6: { nombre: 'Buena recuperación',         entreno: 'series', alternativas: ['tempo', 'fondo'],
       consejo: 'Asimilas bien: buen momento para meter carga y estímulos de calidad.' },
  7: { nombre: 'Sobreentrenamiento no funcional', entreno: 'descanso', alternativas: ['recuperacion'],
       consejo: 'Cansado y empeorando: prioriza descansar varios días antes de volver a cargar.' },
  8: { nombre: 'Mal ajuste de estímulos',    entreno: 'fondo', alternativas: ['recuperacion'],
       consejo: 'Tu readiness es normal pero empeoras: revisa el tipo de entrenos que haces.' },
  9: { nombre: 'Desentrenamiento',           entreno: 'tempo', alternativas: ['series', 'fondo'],
       consejo: 'Fresco pero empeorando: te falta estímulo. Sube la carga poco a poco.' }
};

function nivelReadiness(diferencia) {
  if (diferencia >= UMBRAL_READINESS) return 'alto';
  if (diferencia <= -UMBRAL_READINESS) return 'bajo';
  return 'normal';
}

function calcularCuadrante(mejora, nivel) {
  const fila = { mejorando: 0, estable: 1, sin_mejora: 2 }[mejora];
  const col = { bajo: 0, normal: 1, alto: 2 }[nivel];
  return fila * 3 + col + 1;
}

/* Si vuelves tras días sin apuntar, el agudo mezcla días antiguos: la matriz no es
 * fiable y la app se guía solo por cómo te has levantado hasta tener 7 días nuevos. */
const POR_SENSACION = {
  fatal:   { entreno: 'recuperacion', alternativas: ['descanso'] },
  flojito: { entreno: 'fondo',        alternativas: ['recuperacion'] },
  normal:  { entreno: 'fondo',        alternativas: ['tempo', 'recuperacion'] },
  bien:    { entreno: 'tempo',        alternativas: ['fondo'] },
  a_tope:  { entreno: 'tempo',        alternativas: ['series', 'fondo'] }
};

/*
 * FASE DE LA TEMPORADA (pedido por Juan, 17-12-2026)
 *  - Base:         lo principal es el fondo aeróbico.
 *  - Específica:   lo principal son los tempos / umbrales.
 *  - Competición:  lo principal son las series de intensidad.
 * Los otros estímulos de calidad nunca desaparecen: "reparto" es la proporción
 * orientativa de sesiones de calidad en 14 días. Si uno lleva tiempo sin hacerse
 * y está por debajo de su parte, se propone ese día para no perder la adaptación.
 * La fase SOLO elige dentro de lo que ya permiten el cuadrante y cómo te levantas:
 * nunca sube la intensidad por encima de la lógica de recuperación.
 */
const FASES = {
  base:        { nombre: 'Base',        principal: 'fondo',  reparto: { fondo: 0.7, tempo: 0.2, series: 0.1 },
                 texto: 'Construir motor aeróbico: muchas horas suaves y algo de calidad para no perder chispa.' },
  especifica:  { nombre: 'Específica',  principal: 'tempo',  reparto: { tempo: 0.45, fondo: 0.35, series: 0.2 },
                 texto: 'Subir el ritmo sostenido: tempos y umbrales, sin abandonar el fondo ni la intensidad.' },
  competicion: { nombre: 'Competición', principal: 'series', reparto: { series: 0.45, fondo: 0.35, tempo: 0.2 },
                 texto: 'Afilar para competir: series de intensidad, con fondo para mantener la base.' }
};
const CALIDAD = ['fondo', 'tempo', 'series'];
const DIAS_VENTANA_FASE = 14;
const DIAS_SIN_ESTIMULO = 7;   // a partir de aquí un estímulo secundario se considera olvidado
const MIN_SESIONES_REPARTO = 4; // sesiones apuntadas necesarias para calcular el reparto

function diasHasta(desde, hasta) {
  const d = iso => { const [a, m, dd] = iso.split('-').map(Number); return Date.UTC(a, m - 1, dd); };
  return Math.round((d(hasta) - d(desde)) / 86400000);
}

/* Elige el principal según la fase entre los entrenos permitidos hoy. */
function aplicarFase(fase, permitidos, historial, fechaHoy) {
  const f = FASES[fase];
  const candidatos = permitidos.filter(t => CALIDAD.includes(t));
  if (!f || !candidatos.length) return null;
  // el preferido de la fase o, si hoy no se permite, el más cercano por debajo
  const idx = t => ORDEN_INTENSIDAD.indexOf(t);
  const preferido = candidatos.includes(f.principal)
    ? f.principal
    : candidatos.filter(t => idx(t) <= idx(f.principal)).sort((a, b) => idx(b) - idx(a))[0] || candidatos[0];

  // reparto real de los últimos 14 días (según el entreno que apuntas como hecho)
  const recientes = historial.filter(r => r.hecho && CALIDAD.includes(familia(r.hecho)) && diasHasta(r.fecha, fechaHoy) <= DIAS_VENTANA_FASE);
  const ultimaVez = t => {
    const r = historial.find(x => familia(x.hecho) === t);
    return r ? diasHasta(r.fecha, fechaHoy) : Infinity;
  };
  let elegido = preferido, motivo = '';
  if (recientes.length >= MIN_SESIONES_REPARTO) {
    const parte = t => recientes.filter(r => familia(r.hecho) === t).length / recientes.length;
    // gana el que más por debajo esté de su parte; el principal gana los empates y
    // un secundario solo entra si lleva al menos una semana sin hacerse
    const deficit = t => (f.reparto[t] || 0) - parte(t);
    const olvidado = candidatos
      .filter(t => t !== preferido && ultimaVez(t) >= DIAS_SIN_ESTIMULO && deficit(t) > 0 && deficit(t) > deficit(preferido))
      .sort((a, b) => deficit(b) - deficit(a))[0];
    if (olvidado) {
      elegido = olvidado;
      const d = ultimaVez(olvidado);
      motivo = `Fase ${f.nombre}: lo principal es ${ENTRENOS[f.principal].titulo.toLowerCase()}, pero ${d === Infinity ? 'en las dos últimas semanas no has hecho' : `hace ${d} días que no haces`} ${ENTRENOS[olvidado].titulo.toLowerCase()}. Hoy toca para no perder esa adaptación.`;
    }
  }
  if (!motivo) {
    motivo = elegido === f.principal
      ? `Fase ${f.nombre}: ${ENTRENOS[f.principal].titulo.toLowerCase()} es tu entreno principal.`
      : `Fase ${f.nombre}: lo principal sería ${ENTRENOS[f.principal].titulo.toLowerCase()}, pero hoy tu estado no lo permite, así que toca lo más parecido.`;
  }
  return { tipo: elegido, motivo };
}

/*
 * FUERZA COMO COMPLEMENTO (aprobado por Juan, 17-12-2026)
 * Sesiones por semana: Base 2, Específica 1, Competición 1 (sin fase, 1).
 * Se propone solo si hoy estás para entrenar (Normal o mejor y sin cuadrante 7),
 * si en los últimos 7 días llevas menos de las que tocan y si ayer no hiciste fuerza.
 * Piernas (inferior) solo en días suaves (fondo o recuperación), nunca dos días
 * seguidos ni a 3 días o menos de competir; si no, tren superior.
 */
const FUERZA_SEMANA = { base: 2, especifica: 1, competicion: 1, ninguna: 1 };

function recomendarFuerza(hoy, historial, tipo, cuadrante, fase, diasCompeticion) {
  if (!['normal', 'bien', 'a_tope'].includes(hoy.predisposicion) || cuadrante === 7 || tipo === 'descanso') return null;
  const objetivo = FUERZA_SEMANA[fase] || FUERZA_SEMANA.ninguna;
  const semana = historial.filter(r => r.fecha && diasHasta(r.fecha, hoy.fecha) <= 6 && ['fuerza_sup', 'fuerza_inf'].includes(r.hecho));
  if (semana.length >= objetivo) return null;
  const ayer = historial.find(r => r.fecha && diasHasta(r.fecha, hoy.fecha) === 1);
  if (['fuerza_sup', 'fuerza_inf'].includes(ayer?.hecho)) return null;
  const cercaCarrera = diasCompeticion !== null && diasCompeticion !== undefined && diasCompeticion >= 0 && diasCompeticion <= 3;
  const piernas = ['fondo', 'recuperacion'].includes(tipo) && !cercaCarrera;
  const faltan = objetivo - semana.length;
  const nombreFase = FASES[fase] ? `en fase ${FASES[fase].nombre}` : 'sin fase';
  return {
    tipo: piernas ? 'fuerza_inf' : 'fuerza_sup',
    motivo: `Llevas ${semana.length} de ${objetivo} sesión${objetivo === 1 ? '' : 'es'} de fuerza esta semana (${nombreFase}). ` +
      (piernas
        ? 'Hoy es un día suave: buen momento para piernas, después de la bici o separado unas horas. Mañana la app no te pondrá intensidad como principal.'
        : cercaCarrera ? 'Compites en pocos días: solo tren superior y core, nada de piernas.'
        : 'Hoy hay intensidad en la bici: mejor tren superior y core para no cargar las piernas.') +
      (faltan > 1 ? ' Te queda alguna más en la semana.' : '')
  };
}

function recomendar(hoy, historial, metricas, opciones = {}) {
  const diasRegistrados = historial.length + 1;
  const nivel = metricas ? nivelReadiness(metricas.diferencia) : 'normal';
  const cuadrante = calcularCuadrante(hoy.mejora, nivel);
  const info = opciones.datosAntiguos ? POR_SENSACION[hoy.predisposicion] : CUADRANTES[cuadrante];

  // Las sensaciones de hoy mandan: ponen un tope al entreno del cuadrante.
  const tope = { fatal: 'recuperacion', flojito: 'fondo', normal: 'series', bien: 'series', a_tope: 'series' }[hoy.predisposicion];
  let tipo = info.entreno;
  let aviso = '';
  if (ORDEN_INTENSIDAD.indexOf(tipo) > ORDEN_INTENSIDAD.indexOf(tope)) {
    tipo = tope;
    aviso = 'Rebajado por cómo te has levantado hoy.';
  }
  // Alternativas: las del cuadrante que no pasen del tope de hoy (ni repitan el principal).
  const limite = ORDEN_INTENSIDAD.indexOf(tope);
  // Si hoy se ha rebajado, también vale la opción justo por debajo: siempre se puede hacer menos.
  const unoMenos = tipo !== info.entreno ? ORDEN_INTENSIDAD[ORDEN_INTENSIDAD.indexOf(tipo) - 1] : null;
  let alternativas = [...(info.alternativas || []), ...(unoMenos ? [unoMenos] : [])]
    .filter(t => t !== tipo && ORDEN_INTENSIDAD.indexOf(t) <= limite)
    .filter((t, i, a) => a.indexOf(t) === i);

  // La fase reordena lo permitido. Si el cuadrante pide descanso o recuperación
  // (vas cargado), la recuperación manda y la fase no cambia nada.
  let motivoFase = '';
  if (opciones.fase && FASES[opciones.fase]) {
    if (CALIDAD.includes(tipo)) {
      const permitidos = [tipo, ...alternativas];
      const r = aplicarFase(opciones.fase, permitidos, historial, hoy.fecha);
      if (r) {
        alternativas = permitidos.filter(t => t !== r.tipo);
        tipo = r.tipo;
        motivoFase = r.motivo;
      }
    } else {
      motivoFase = `Fase ${FASES[opciones.fase].nombre}: hoy manda la recuperación; la fase vuelve a contar cuando estés para entrenar con calidad.`;
    }
  }
  // Tras fuerza de piernas, el día siguiente nada de intensidad como principal.
  const ayer = historial.find(r => r.fecha && hoy.fecha && diasHasta(r.fecha, hoy.fecha) === 1);
  let motivoFuerza = '';
  if (ayer?.hecho === 'fuerza_inf' && ['tempo', 'series'].includes(tipo)) {
    alternativas = [tipo, ...alternativas.filter(t => t !== 'fondo')];
    tipo = 'fondo';
    motivoFuerza = 'Ayer hiciste fuerza de piernas: hoy no toca intensidad como entreno principal. Mejor fondo aeróbico para que las piernas asimilen el trabajo.';
    if (motivoFase) motivoFase = `Fase ${FASES[opciones.fase].nombre}: el entreno de tu fase queda como opción para otro día.`;
  }

  if (opciones.datosAntiguos) {
    aviso = `Vuelves tras ${opciones.datosAntiguos} días sin apuntar: tu media de la semana aún mezcla días antiguos, así que hoy me guío solo por cómo te has levantado. Con 7 días seguidos nuevos vuelve la matriz.`;
  } else if (diasRegistrados < DIAS_MINIMOS_BASAL) {
    aviso += (aviso ? ' ' : '') + `Con ${diasRegistrados} día${diasRegistrados === 1 ? '' : 's'} de datos el cuadrante es orientativo.`;
  }

  // Concreta la variante de series (intensivas o extensivas).
  let motivoSeries = '';
  if (!opciones.datosAntiguos && (tipo === 'series' || alternativas.includes('series'))) {
    const v = varianteSeries(hoy, cuadrante, opciones.fase);
    const otra = v.tipo === 'series_int' ? 'series_ext' : 'series_int';
    if (tipo === 'series') {
      tipo = v.tipo;
      motivoSeries = v.motivo;
      alternativas = [...alternativas, otra];
    }
    alternativas = alternativas.map(t => t === 'series' ? v.tipo : t);
  }
  const fuerza = opciones.datosAntiguos ? null : recomendarFuerza(hoy, historial, familia(tipo), cuadrante, opciones.fase, opciones.diasCompeticion);

  return {
    tipo,
    ...ENTRENOS[tipo],
    alternativas,
    cuadrante,
    cuadranteNombre: CUADRANTES[cuadrante].nombre,
    consejo: CUADRANTES[cuadrante].consejo,
    sinMatriz: !!opciones.datosAntiguos,
    motivoFase,
    motivoFuerza,
    motivoSeries,
    fuerza,
    aviso
  };
}

/*
 * AFINAMIENTO ANTES DE COMPETIR. El tapering solo hace falta si llegas con
 * fatiga; se decide con el readiness agudo frente al basal. En ciclismo más de
 * una semana es raro y más de dos, excesivo. Se baja el volumen y se mantiene
 * algo de intensidad, porque tras 3–4 días sin estímulo empiezan a perderse
 * adaptaciones.
 */
/* Plan orientativo día a día para la última semana (D-7 … D0). Mantiene la frecuencia,
 * un día de intensidad a mitad de semana, nunca más de 3 días sin algo de intensidad
 * y una activación el día antes. Con fatiga se baja más el volumen (40–60 %). */
function planCompeticion(conFatiga) {
  const con = [
    ['fondo', 'Fondo con un 40 % menos de volumen'],
    ['recuperacion', 'Recuperación activa'],
    ['series', 'Series cortas: menos series y recuperación completa (exigente, no a tope)'],
    ['fondo', 'Fondo suave, la mitad de lo habitual'],
    ['descanso', 'Descanso o recuperación muy suave'],
    ['fondo', 'Fondo corto con 2–3 cambios de ritmo'],
    ['recuperacion', 'Activación: 30–45 min con 3 × 1 min a ritmo de carrera'],
    ['series', 'Competición']
  ];
  const sin = [
    ['tempo', 'Tempo con un 15 % menos de volumen'],
    ['fondo', 'Fondo normal'],
    ['series', 'Series con un 20 % menos de volumen'],
    ['recuperacion', 'Recuperación activa'],
    ['fondo', 'Fondo con algunos cambios de ritmo'],
    ['descanso', 'Descanso o recuperación muy suave'],
    ['recuperacion', 'Activación: 30–45 min con 3 × 1 min a ritmo de carrera'],
    ['series', 'Competición']
  ];
  return (conFatiga ? con : sin).map(([tipo, texto], i) => ({ faltan: 7 - i, tipo, texto }));
}

function consejoCompeticion(dias, metricas, diasDatos = 0) {
  if (dias === null || dias < 0 || dias > 14) return null;
  const titulo = dias === 0 ? 'Hoy compites' : `Compites en ${dias} día${dias === 1 ? '' : 's'}`;
  if (dias === 0) return { titulo, texto: 'Calienta bien y sal con confianza. El trabajo ya está hecho.' };
  if (dias > 7) {
    return { titulo, texto: 'Aún no toca afinar. Sigue con lo que marque la matriz y vigila tu readiness: si a una semana de la carrera estás por debajo de tu normal, harás una semana de afinamiento.' };
  }
  if (!metricas) {
    return { titulo, texto: 'Registra cómo te sientes este día y te diré si te conviene afinar.' };
  }
  if (diasDatos < DIAS_MINIMOS_BASAL) {
    return { titulo, clase: 'aviso', texto: `Con ${diasDatos} día${diasDatos === 1 ? '' : 's'} de datos aún no puedo saber si llegas con fatiga. Por defecto: mantén la frecuencia, baja el volumen sobre un 15–20 % y haz una activación el día antes. Si te notas cansado, bájalo más (40–60 %).` };
  }
  const dif = metricas.diferencia;
  if (dif !== null && dif <= -UMBRAL_READINESS) {
    return { titulo, clase: 'fatigando', texto: 'Llegas con fatiga (readiness por debajo de tu normal), así que te conviene afinar: baja el volumen un 40–60 %, mantén la frecuencia y haz un día de intensidad a mitad de semana con menos series o más recuperación (exigente, no a tope). El día antes, una activación corta. No pases más de 3 días sin algo de intensidad.' };
  }
  return { titulo, clase: 'fresco', texto: 'Llegas sin fatiga marcada: no necesitas un afinamiento marcado. Mantén la frecuencia, baja un poco el volumen (sobre un 15–20 %), conserva un día de intensidad corto y haz una activación el día antes. Descansar de más también hace perder sensaciones.' };
}

if (typeof module !== 'undefined') module.exports = { familia, recomendar, planCompeticion, FASES, FUERZA_SEMANA, calcularCuadrante, nivelReadiness, CUADRANTES, consejoCompeticion };
