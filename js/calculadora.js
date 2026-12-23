/* Calculadora de zonas y rendimiento (calculadora.html).

   Modelo principal: rendimiento = A · t^B (ajuste por mínimos cuadrados en logaritmos).
   - Ciclismo: rendimiento = potencia (W). Carrera: velocidad (m/s), que se muestra como ritmo.
   - Más allá del test más largo se puede restar una fatiga extra K al exponente, de forma progresiva
     (K_DEF: 0 en ciclismo, 0,06 en carrera). Se ve y se cambia en «Ajustes avanzados».
   - Calidad: con 3 o más esfuerzos se mira cuánto se separa cada uno de la curva (residuos).
   - Modelo de comparación: potencia crítica de 2 parámetros (recta trabajo–tiempo).
   - Zonas: los límites son lo que la curva estima para 12 h, 4 h, 1 h, 15′, 5′ y 30″ (7 zonas, como en la app).
   - Series con RPE (solo ciclismo): se dibujan sobre la curva de potencias estimadas. No entran en ningún cálculo del modelo.
   Los datos se guardan en este navegador (CALC_CLAVE). Solo las series de la curva van además a la cuenta,
   si se ha iniciado sesión (series.js y nube.js). */

(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const CLAVE_TEMA = 'conplex.tema.v1';
  const CALC_CLAVE = 'conplex.calculadora.v1';
  const TEMAS = ['auto', 'claro', 'oscuro'];

  /* ---------- formato ---------- */
  const formatos = {};
  const fmt = (x, d = 0) => (formatos[d] ||= new Intl.NumberFormat('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d })).format(x);
  function fmtDur(s) {
    if (s < 60) return Math.round(s) + '″';
    if (s < 3600) { let m = Math.floor(s / 60), sg = Math.round(s % 60); if (sg === 60) { m++; sg = 0; } return sg ? `${m}′ ${sg}″` : `${m}′`; }
    let h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60); if (m === 60) { h++; m = 0; }
    return m ? `${h} h ${m}′` : `${h} h`;
  }
  function fmtRitmo(sk, unidad) {
    let m = Math.floor(sk / 60), s = Math.round(sk % 60); if (s === 60) { m++; s = 0; }
    return `${m}:${String(s).padStart(2, '0')}${unidad ? ' /km' : ''}`;
  }

  /* ---------- configuración ---------- */
  const NFILAS = 4;
  // duraciones válidas de los esfuerzos: ciclismo 1 min – 2 h, carrera 4 min – 10 h
  const RANGO = { bici: [60, 7200], carrera: [240, 36000] };
  const RANGO_TXT = { bici: '1 minuto y 2 horas', carrera: '4 minutos y 10 horas' };
  const DUR_TABLA = {
    bici: [[60, '1′'], [240, '4′'], [360, '6′'], [480, '8′'], [600, '10′'], [720, '12′'], [1200, '20′'], [1800, '30′'], [3600, '1 h'], [7200, '2 h']],
    carrera: [[300, '5′'], [600, '10′'], [1200, '20′'], [1800, '30′'], [3600, '1 h'], [7200, '2 h'], [10800, '3 h'], [18000, '5 h'], [28800, '8 h']]
  };
  const T_LIM = [43200, 14400, 3600, 900, 300, 30];   // límites de zona: 12 h, 4 h, 1 h, 15′, 5′, 30″
  const K_DEF = { bici: 0, carrera: 0.06 };
  const K_MAX = 0.12;
  // Perfiles según % de pérdida por duplicación. En carrera la media es más baja
  // (la fórmula de Riegel, exponente 1,06, equivale a un 4 % por duplicación).
  const ESCALERA = { bici: [4.5, 6.5, 8.5, 10.5], carrera: [2.5, 3.5, 5.0, 6.5] };
  const PERFILES = [
    ['Ultrarresistente', 'Tu rendimiento apenas cae con las horas: perfil muy de pruebas largas y ultras.'],
    ['Fondista', 'Aguantas la fatiga mejor que la media: las pruebas largas juegan a tu favor.'],
    ['Equilibrado', 'Tu caída con la duración está en la media de los deportistas de resistencia.'],
    ['Intenso', 'Pierdes algo más que la media al alargar: rindes mejor en esfuerzos cortos y duros.'],
    ['Explosivo', 'Tu rendimiento cae rápido con la duración: tu terreno son los esfuerzos cortos.']
  ];
  const ZONAS = [
    { n: 'Recuperación', r: 'más de 12 h', rpe: '1–2', fc: [0, 0.65], d: 'Muy suave: recuperación, calentamiento y vuelta a la calma.' },
    { n: 'Fondo', r: '12 h – 4 h', rpe: '3–4', fc: [0.65, 0.80], d: 'Lo largo y constante. Puedes hablar sin problema.' },
    { n: 'Tempo', r: '4 h – 1 h', rpe: '5–6', fc: [0.80, 0.87], d: 'Ritmo sostenido de bloques largos. Hablas solo a frases cortas.' },
    { n: 'Umbral', r: '1 h – 15′', rpe: '7–8', fc: [0.87, 0.93], d: 'Bloques de 10–20 min. Respiración fuerte, pero controlada.' },
    { n: 'VO₂máx', r: '15′ – 5′', rpe: '8–9', fc: [0.93, 1.00], d: 'Series extensivas de 3–6 min con recuperación incompleta.' },
    { n: 'Anaeróbica', r: '5′ – 30″', rpe: '9–10', fc: null, d: 'Series intensivas de 30 s a 2 min con recuperación completa.' },
    { n: 'Neuromuscular', r: 'menos de 30″', rpe: '10', fc: null, d: 'Sprints de pocos segundos, a tope.' }
  ];
  const TXT = {
    bici: {
      inst: 'Duración y potencia media de cada esfuerzo máximo, de 1 minuto a 2 horas. Los dos primeros son obligatorios.',
      cab: ['', 'Minutos', 'Segundos', 'Vatios'], mag: 'potencia',
      tEst: 'Potencias estimadas', tCP: 'Tu CP y tu W′', lCP: 'Potencia crítica (CP)', lWP: 'W′ (reserva de trabajo)',
      nCP: 'Modelo clásico de 2 parámetros (recta trabajo–tiempo) con tus mismos esfuerzos. Funciona bien entre 2 y 20 minutos; fuera de ahí, tómalo como orientativo.',
      nGraf: 'Entre 10 y 20 minutos las dos curvas casi coinciden. Al alargar, la de potencia crítica se aplana hacia la CP y tu curva sigue bajando, que es lo que pasa en la realidad. La franja es el rango de tus tests; fuera de ella la curva es más clara porque es una extrapolación.',
      med: 'Potencia', ejeY: 'POTENCIA (W)', crit: 'Potencia crítica',
      kNota: 'En ciclismo no se aplica por defecto (0,00). Súbelo si en pruebas muy largas sueles quedarte por debajo de lo estimado.'
    },
    carrera: {
      inst: 'Distancia y tiempo de cada esfuerzo máximo (una carrera o un test cronometrado), de 4 minutos a 10 horas. Los dos primeros son obligatorios.',
      cab: ['', 'Metros', 'Minutos', 'Segundos'], mag: 'velocidad',
      tEst: 'Ritmos estimados', tCP: 'Tu VC y tu D′', lCP: 'Velocidad crítica (VC)', lWP: 'D′ (reserva de distancia)',
      nCP: 'Modelo clásico de 2 parámetros (recta distancia–tiempo) con tus mismos esfuerzos. Funciona bien entre 2 y 20 minutos; fuera de ahí, tómalo como orientativo.',
      nGraf: 'Entre 10 y 20 minutos las dos curvas casi coinciden. Al alargar, la de velocidad crítica se aplana hacia la VC y tu curva sigue empeorando el ritmo, que es lo que pasa en la realidad. La franja es el rango de tus tests; fuera de ella la curva es más clara porque es una extrapolación.',
      med: 'Ritmo /km', ejeY: 'RITMO (min/km) · más rápido arriba', crit: 'Velocidad crítica',
      kNota: 'En carrera, 0,06 por defecto: más allá de tu test más largo la pérdida por duplicación sube unos 4 puntos, poco a poco, por el impacto y el daño muscular. Ponlo a 0 para extrapolar sin corrección.'
    }
  };
  const EJEMPLO = { bici: [[5, 0, 532], [12, 0, 488], [35, 0, 441]], carrera: [[3000, 11, 30], [10000, 41, 20], [21097, 91, 30]] };
  const CAMPOS = { bici: ['min', 'seg', 'pot'], carrera: ['met', 'min', 'seg'] };
  const ATRIB = { min: [0, 600, 'min'], seg: [0, 59, 'seg'], pot: [1, 2500, 'W'], met: [0, 300000, 'm'] };

  // Series con RPE. Solo se comparan con la curva las que duran entre 1 min y 2 h, como las potencias estimadas.
  const S_MIN = SERIES_T_MIN, S_MAX = SERIES_T_MAX, S_MAX_FILAS = 20;
  const CAMPOS_SERIE = [['min', 'Minutos', 0, 600, 'min'], ['seg', 'Segundos', 0, 59, 'seg'], ['w', 'Vatios máx.', 1, 2500, 'W']];

  /* ---------- estado (se guarda en este navegador) ---------- */
  let modo = 'bici';
  const kModo = { ...K_DEF };
  let valores = { bici: {}, carrera: {} };
  const serieVacia = () => ({ tipo: 'VO₂máx', min: '', seg: '', w: '', rpe: '' });
  let series = [serieVacia()];   // lo escrito en la cartela
  let enCurva = [];              // las series registradas en la curva, una por duración
  let quitadas = null;           // las series del último borrado, para poder deshacerlo

  function guardar() {
    try { localStorage.setItem(CALC_CLAVE, JSON.stringify({ modo, k: kModo, v: valores, series, peso: $('peso').value, fc: $('fcmax').value })); } catch { /* sin almacenamiento */ }
  }
  function cargar() {
    try {
      const s = JSON.parse(localStorage.getItem(CALC_CLAVE) || 'null');
      if (!s) return;
      if (s.modo === 'bici' || s.modo === 'carrera') modo = s.modo;
      for (const m of ['bici', 'carrera']) { const x = parseFloat(s.k?.[m]); if (x >= 0 && x <= K_MAX) kModo[m] = x; }
      if (s.v) valores = { bici: s.v.bici || {}, carrera: s.v.carrera || {} };
      if (Array.isArray(s.series) && s.series.length) {
        series = s.series.slice(0, S_MAX_FILAS).map(x => {
          const limpia = serieVacia();
          for (const c of ['min', 'seg', 'w', 'rpe']) limpia[c] = String(x?.[c] ?? '').replace(/[^0-9.]/g, '');
          if (TIPOS_SERIE.includes(x?.tipo)) limpia.tipo = x.tipo;
          return limpia;
        });
      }
      // hasta la v54 lo registrado seguía escrito en la cartela: se quita de ahí lo que ya está en la curva
      const registrada = x => enCurva.some(q => q.tipo === x.tipo && q.t === Number(x.min) * 60 + Number(x.seg) && q.w === Number(x.w) && q.rpe === Number(x.rpe));
      series = series.filter(x => !registrada(x));
      if (!series.length) series = [serieVacia()];
      if (s.peso) $('peso').value = s.peso;
      if (s.fc) $('fcmax').value = s.fc;
    } catch { /* datos guardados rotos: se ignoran */ }
  }

  /* ---------- tema e iconos (igual que el resto de la web) ---------- */
  function aplicarTema() {
    let tema = localStorage.getItem(CLAVE_TEMA);
    if (!TEMAS.includes(tema)) tema = 'auto';
    if (tema === 'auto') delete document.documentElement.dataset.tema;
    else document.documentElement.dataset.tema = tema;
    $('cambiar-tema').innerHTML = icono({ auto: 'auto', claro: 'sol', oscuro: 'luna' }[tema]);
    $('cambiar-tema').setAttribute('aria-label', 'Tema ' + { auto: 'automático', claro: 'claro', oscuro: 'oscuro' }[tema] + '. Pulsa para cambiar');
    const oscuro = tema === 'oscuro' || (tema === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
    document.querySelector('meta[name="theme-color"]').content = oscuro ? '#0d1322' : '#f4f6fb';
  }
  function ponerIconos() {
    document.querySelectorAll('[data-icono]').forEach(el => { if (!el.firstElementChild) el.insertAdjacentHTML('afterbegin', icono(el.dataset.icono)); });
  }

  /* ---------- filas de entrada ---------- */
  const campo = (c, i) => $(`f-${c}${i}`);
  const num = el => (el.value === '' ? NaN : parseFloat(el.value));

  function construirFilas() {
    $('cab').innerHTML = TXT[modo].cab.map(c => `<th>${c}</th>`).join('');
    let h = '';
    for (let i = 0; i < NFILAS; i++) {
      h += `<tr><td class="lbl">Esfuerzo ${i + 1}${i > 1 ? '<small>opcional</small>' : ''}</td>`;
      for (const c of CAMPOS[modo]) {
        const [mn, mx, ph] = ATRIB[c];
        const v = String(valores[modo][c + i] ?? '').replace(/[^0-9.]/g, '');
        h += `<td><input type="number" inputmode="numeric" id="f-${c}${i}" data-c="${c}${i}" min="${mn}" max="${mx}" step="1" placeholder="${ph}" aria-label="Esfuerzo ${i + 1}, ${ph}" value="${v}"></td>`;
      }
      h += '</tr>';
    }
    $('filas').innerHTML = h;
    $('filas').querySelectorAll('input').forEach(el => el.addEventListener('input', () => { valores[modo][el.dataset.c] = el.value; calcular(); }));
  }

  /* ---------- lectura y validación ---------- */
  function leerPuntos() {
    const pts = [], err = [], ojo = [];
    for (let i = 0; i < NFILAS; i++) {
      const els = CAMPOS[modo].map(c => campo(c, i));
      els.forEach(e => e.classList.remove('mal'));
      if (els.every(e => e.value === '')) continue;
      const eMin = campo('min', i), eSeg = campo('seg', i);
      const mi = num(eMin) || 0, sg = num(eSeg) || 0;
      const et = `Esfuerzo ${i + 1}: `;
      if (sg < 0 || sg >= 60 || mi < 0) { ojo.push(et + 'los segundos van de 0 a 59. No se usa en el cálculo.'); (sg < 0 || sg >= 60 ? eSeg : eMin).classList.add('mal'); continue; }
      const t = mi * 60 + sg;
      let y;
      if (modo === 'bici') {
        const eP = campo('pot', i), p = num(eP);
        if (!(t > 0) || !(p > 0)) { ojo.push(et + 'completa la duración y la potencia.'); if (!(t > 0)) eMin.classList.add('mal'); if (!(p > 0)) eP.classList.add('mal'); continue; }
        if (p > 2500) { ojo.push(et + 'esa potencia no parece válida. No se usa en el cálculo.'); eP.classList.add('mal'); continue; }
        y = p;
      } else {
        const eM = campo('met', i), d = num(eM);
        if (!(t > 0) || !(d > 0)) { ojo.push(et + 'completa los metros y el tiempo.'); if (!(t > 0)) eMin.classList.add('mal'); if (!(d > 0)) eM.classList.add('mal'); continue; }
        if (d < 400 || d > 300000) { ojo.push(et + `${fmt(d)} m no parece una distancia de test válida. No se usa en el cálculo.`); eM.classList.add('mal'); continue; }
        y = d / t;
        if (y > 7) { ojo.push(et + `sale un ritmo de ${fmtRitmo(1000 / y, true)}, que no parece real. Revisa la distancia y el tiempo.`); eM.classList.add('mal'); continue; }
      }
      if (t < RANGO[modo][0] || t > RANGO[modo][1]) { ojo.push(et + `la duración tiene que estar entre ${RANGO_TXT[modo]} (has puesto ${fmtDur(t)}). No se usa en el cálculo.`); eMin.classList.add('mal'); continue; }
      pts.push({ t, y, fila: i });
    }
    pts.sort((a, b) => a.t - b.t);
    for (let j = 1; j < pts.length; j++) {
      if (pts[j].t === pts[j - 1].t) { err.push(`Hay dos esfuerzos que duran lo mismo (${fmtDur(pts[j].t)}). Usa duraciones distintas.`); return { pts, err, ojo }; }
    }
    for (let j = 1; j < pts.length; j++) {
      if (pts[j].y >= pts[j - 1].y) {
        err.push(modo === 'bici'
          ? `Datos incoherentes: el esfuerzo de ${fmtDur(pts[j].t)} tiene igual o más potencia que el de ${fmtDur(pts[j - 1].t)}. Al alargar un esfuerzo máximo la potencia tiene que bajar. Revisa que todos fueran a tope.`
          : `Datos incoherentes: el esfuerzo de ${fmtDur(pts[j].t)} va igual o más rápido que el de ${fmtDur(pts[j - 1].t)}. Al alargar un esfuerzo máximo el ritmo tiene que empeorar. Revisa que todos fueran a tope.`);
        campo(modo === 'bici' ? 'pot' : 'met', pts[j].fila).classList.add('mal');
        return { pts, err, ojo };
      }
    }
    if (pts.length >= 2 && pts[pts.length - 1].t < 2 * pts[0].t)
      ojo.push('Tus esfuerzos duran casi lo mismo. Para que la curva sea fiable, el más largo debería durar al menos el doble que el más corto.');
    return { pts, err, ojo };
  }

  /* ---------- series con RPE ---------- */
  const serieEnBlanco = s => ['min', 'seg', 'w', 'rpe'].every(c => s[c] === '');

  function construirSeries() {
    $('series-filas').innerHTML = series.map((s, i) => {
      const et = `Serie ${i + 1}, `;
      return `<div class="serie-fila" data-i="${i}">`
        + `<label class="s-tipo"><span>Tipo de serie</span><select data-c="tipo" aria-label="${et}tipo">${TIPOS_SERIE.map(t => `<option${t === s.tipo ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`
        + CAMPOS_SERIE.map(([c, n, mn, mx, ph]) => `<label class="s-${c}"><span>${n}</span><input type="number" inputmode="numeric" data-c="${c}" min="${mn}" max="${mx}" step="1" placeholder="${ph}" value="${s[c]}" aria-label="${et}${n.toLowerCase()}"></label>`).join('')
        + `<label class="s-rpe"><span>RPE</span><select data-c="rpe" aria-label="${et}RPE"><option value="">—</option>${Array.from({ length: 10 }, (_, k) => `<option${String(k + 1) === s.rpe ? ' selected' : ''}>${k + 1}</option>`).join('')}</select></label>`
        + `<button type="button" class="serie-quitar s-quitar" aria-label="Quitar serie ${i + 1}">${icono('papelera')}</button></div>`;
    }).join('');
    $('serie-mas').disabled = series.length >= S_MAX_FILAS;
    pintarBotonEjemplo();
  }
  // el ejemplo solo se ofrece sin series apuntadas, para no borrar las del usuario
  const pintarBotonEjemplo = () => { $('serie-ejemplo').style.display = !enCurva.length && series.every(serieEnBlanco) ? '' : 'none'; };

  function leerSeries() {
    const buenas = [], filasBuenas = [], ojo = [];
    series.forEach((s, i) => {
      const fila = $('series-filas').children[i];
      const marcar = (c, mal) => fila.querySelector(`[data-c="${c}"]`).classList.toggle('mal', mal);
      ['min', 'seg', 'w', 'rpe'].forEach(c => marcar(c, false));
      if (serieEnBlanco(s)) return;
      const et = `Serie ${i + 1}: `;
      const mi = Number(s.min), sg = Number(s.seg), t = mi * 60 + sg, w = Number(s.w), rpe = Number(s.rpe);
      const faltan = [];
      if (!(t > 0)) { faltan.push('la duración'); marcar('min', true); }
      if (!(w > 0)) { faltan.push('los vatios'); marcar('w', true); }
      if (!(rpe >= 1 && rpe <= 10)) { faltan.push('el RPE'); marcar('rpe', true); }
      if (faltan.length) { ojo.push(`${et}completa ${faltan.join(', ').replace(/, ([^,]*)$/, ' y $1')}.`); return; }
      if (sg >= 60) { ojo.push(et + 'los segundos van de 0 a 59.'); marcar('seg', true); return; }
      if (t < S_MIN || t > S_MAX) { ojo.push(et + 'la duración tiene que estar entre 5 segundos y 10 horas.'); marcar('min', true); return; }
      if (w > 2500) { ojo.push(et + 'esa potencia no parece válida.'); marcar('w', true); return; }
      buenas.push({ t, w, rpe, tipo: s.tipo });
      filasBuenas.push(s);
    });
    return { buenas, filasBuenas, ojo };
  }

  // «Actualizar curva»: pasa a la curva solo lo escrito en la cartela; lo demás se queda como estaba.
  function pasarACurva() {
    const { buenas, filasBuenas } = leerSeries();
    // si se escriben a la vez dos series del mismo tiempo, cuenta la de más vatios
    const nuevas = unirSeries([], buenas.sort((a, b) => a.w - b.w));
    const cambiadas = nuevas.filter(q => enCurva.some(x => x.t === q.t && !x.ejemplo)).length, anadidas = nuevas.length - cambiadas;
    if (nuevas.length) { apuntarSeries(nuevas); enCurva = leerSeriesLocales().series; quitadas = null; avisarCambioNube(); }
    series = series.filter(x => !filasBuenas.includes(x));
    if (!series.length) series = [serieVacia()];
    construirSeries();
    calcular();
    pintarAvisos([], leerSeries().ojo, [], $('avisos-series'));   // lo incompleto sigue en la cartela, marcado
    const n = (k, uno, varias) => (k ? `${k} ${k === 1 ? uno : varias}` : '');
    pintarEstado(nuevas.length
      ? `Curva actualizada: ${[n(anadidas, 'serie añadida', 'series añadidas'), n(cambiadas, 'serie cambiada', 'series cambiadas')].filter(Boolean).join(' y ')}.`
      : series.every(serieEnBlanco) ? 'Escribe antes los datos de una serie.' : '');
  }
  function pintarEstado(texto = '') {
    const pendiente = !texto && !series.every(serieEnBlanco);
    $('serie-actualizar').classList.toggle('pendiente', pendiente);
    $('serie-estado').textContent = texto || (pendiente ? 'Pulsa el botón para pasar lo escrito a la curva.' : '');
  }

  /* ---------- modelos ---------- */
  function ajustePL(pts) {
    const n = pts.length;
    let sx = 0, sy = 0, sxx = 0, sxy = 0, syy = 0;
    for (const q of pts) { const x = Math.log(q.t), y = Math.log(q.y); sx += x; sy += y; sxx += x * x; sxy += x * y; syy += y * y; }
    const B = (n * sxy - sx * sy) / (n * sxx - sx * sx);
    const lnA = (sy - B * sx) / n;
    const den = (n * sxx - sx * sx) * (n * syy - sy * sy);
    const r2 = n > 2 && den > 1e-18 ? ((n * sxy - sx * sy) ** 2) / den : null;
    const resid = pts.map(q => (q.y / Math.exp(lnA + B * Math.log(q.t)) - 1) * 100);
    return { lnA, B, r2, resid };
  }
  function ajusteCrit(pts) {
    const n = pts.length;
    let st = 0, sw = 0, stt = 0, stw = 0;
    for (const q of pts) { const w = q.y * q.t; st += q.t; sw += w; stt += q.t * q.t; stw += q.t * w; }
    const crit = (n * stw - st * sw) / (n * stt - st * st);
    return { crit, res: (sw - crit * st) / n };
  }
  // Curva final. Más allá del test más largo (tRef) el exponente baja K poco a poco a lo largo de
  // dos duplicaciones y luego se queda en B − K: la curva no tiene codos.
  function crearCurva(pl, tRef, k) {
    const U = Math.log(4);
    return t => {
      const base = pl.lnA + pl.B * Math.log(t);
      if (k <= 0 || t <= tRef) return Math.exp(base);
      const u = Math.log(t / tRef);
      const pen = u <= U ? k * u * u / (2 * U) : k * (U / 2 + (u - U));
      return Math.exp(base - pen);
    };
  }
  // 0 = dentro del rango de los tests · 1 = hasta el doble o la mitad · 2 = más lejos
  function nivelExtrap(t, t0, t1) {
    if (t >= t0 * 0.999 && t <= t1 * 1.001) return 0;
    return (t > t1 ? t / t1 : t0 / t) <= 2.0001 ? 1 : 2;
  }

  /* ---------- pintado ---------- */
  function pintarAvisos(err, ojo, nota, caja = $('avisos')) {
    caja.innerHTML = '';
    const poner = (lista, clase) => lista.forEach(t => { const d = document.createElement('div'); d.className = clase; d.textContent = t; caja.appendChild(d); });
    poner(err, 'error'); poner(ojo, 'ojo'); poner(nota, 'nota');
  }

  function calcular() {
    guardar();
    const curva = calcularCurva();
    if (modo === 'bici') pintarSeries(curva);
  }

  // Pinta los resultados y devuelve la curva, o null si los esfuerzos aún no permiten calcularla.
  function calcularCurva() {
    const { pts, err, ojo } = leerPuntos();
    const res = $('res');
    if (err.length || pts.length < 2) {
      const nota = [];
      if (!err.length && pts.length === 1) nota.push('Añade al menos otro esfuerzo (mínimo 2) para calcular tu curva.');
      else if (!err.length && !ojo.length) nota.push('Escribe tus esfuerzos o pulsa «Cargar ejemplo» para ver cómo funciona.');
      pintarAvisos(err, ojo, nota);
      res.classList.add('apagado');
      return null;
    }
    const pl = ajustePL(pts);
    if (!(pl.B < 0)) {
      pintarAvisos(['Con estos datos tu rendimiento no baja al alargar la duración, así que no se puede calcular una curva de fatiga. Revisa los esfuerzos.'], ojo, []);
      res.classList.add('apagado');
      return null;
    }
    pintarAvisos([], ojo, []);
    res.classList.remove('apagado');

    const bici = modo === 'bici';
    const t0 = pts[0].t, t1 = pts[pts.length - 1].t;
    const k = kModo[modo];
    const V = crearCurva(pl, t1, k);
    const cc = ajusteCrit(pts);
    let peso = parseFloat($('peso').value); if (!bici || !(peso >= 30 && peso <= 150)) peso = null;
    let fcmax = parseFloat($('fcmax').value); if (!(fcmax >= 120 && fcmax <= 230)) fcmax = null;

    /* pérdida y perfil (con el valor redondeado que se ve, para que casilla y perfil cuadren) */
    const perdida = Math.round((1 - 2 ** pl.B) * 1000) / 10;
    $('perdida').innerHTML = `${fmt(perdida, 1)}<small> %</small>`;
    $('perdida-ext').textContent = k > 0
      ? `Más allá de tu test más largo (${fmtDur(t1)}) la fatiga extra sube poco a poco hasta un ${fmt((1 - 2 ** (pl.B - k)) * 100, 1)} % por duplicación.`
      : 'Fuera del rango de tus tests se extrapola con esta misma pérdida.';
    const esc = ESCALERA[modo];
    let idx = 0; while (idx < esc.length && perdida >= esc[idx]) idx++;
    $('perfil').textContent = PERFILES[idx][0];
    $('perfil-d').textContent = `${PERFILES[idx][1]} Escala de ${bici ? 'ciclismo' : 'carrera'}: ${esc.map(x => fmt(x, 1)).join(' · ')} %.`;

    /* coherencia: cuánto se separa cada esfuerzo de la curva */
    if (pts.length === 2) {
      $('sello').innerHTML = '<span class="sello medio">Solo 2 esfuerzos</span>';
      $('calidad-d').textContent = 'Con 2 puntos la curva pasa justo por los dos y no hay forma de saber si tus datos encajan. Añade un tercer esfuerzo.';
      $('resid').innerHTML = '';
    } else {
      const max = Math.max(...pl.resid.map(Math.abs));
      const [clase, titulo, texto] = max <= 1.5
        ? ['ok', 'Datos coherentes', 'Todos tus esfuerzos quedan a menos de un 1,5 % de la curva.']
        : max <= 3
          ? ['medio', 'Aceptable', 'Algún esfuerzo se separa de la curva entre un 1,5 y un 3 %. Comprueba que todos fueran máximos y en condiciones parecidas.']
          : ['malo', 'Revisa tus datos', 'Algún esfuerzo se separa más de un 3 % de la curva: seguramente no fue máximo o se hizo en condiciones distintas. Las estimaciones son poco fiables.'];
      $('sello').innerHTML = `<span class="sello ${clase}">${titulo}</span>`;
      $('calidad-d').textContent = texto;
      $('resid').innerHTML = pts.map((q, i) => `<tr><td>${fmtDur(q.t)}</td><td><b>${pl.resid[i] >= 0 ? '+' : ''}${fmt(pl.resid[i], 1)} %</b> frente a la curva</td></tr>`).join('')
        + `<tr><td>R²</td><td><b>${fmt(pl.r2, 4)}</b></td></tr>`;
    }

    /* estimaciones */
    let cab = '<th></th>';
    let fila = `<td class="fila-nombre">${bici ? 'Potencia' + (peso ? ' · W/kg' : '') : 'Ritmo · km/h'}</td>`;
    for (const [t, n] of DUR_TABLA[modo]) {
      const nv = nivelExtrap(t, t0, t1);
      cab += `<th class="${nv ? 'ext' + nv : ''}">${n}</th>`;
      const v = V(t);
      fila += bici
        ? `<td class="principal">${fmt(v)} W${peso ? `<small>${fmt(v / peso, 2)} W/kg</small>` : ''}</td>`
        : `<td class="principal">${fmtRitmo(1000 / v)}<small>${fmt(v * 3.6, 1)} km/h</small></td>`;
    }
    $('est-cab').innerHTML = cab;
    $('est-fila').innerHTML = fila;

    /* potencia / velocidad crítica */
    const cpOk = cc.crit > 0 && cc.res > 0;
    if (!cpOk) {
      $('cp').textContent = '—'; $('wp').textContent = '—';
      $('cp-d').textContent = 'No se puede calcular con estos esfuerzos: el modelo de potencia crítica no encaja con tus datos.';
      $('wp-d').textContent = '';
    } else if (bici) {
      $('cp').innerHTML = `${fmt(cc.crit)}<small> W</small>`;
      $('cp-d').textContent = (peso ? `${fmt(cc.crit / peso, 2)} W/kg. ` : '') + 'Según este modelo, lo que podrías sostener «sin límite de tiempo».';
      $('wp').innerHTML = `${fmt(cc.res / 1000, 1)}<small> kJ</small>`;
      $('wp-d').textContent = 'Trabajo que puedes hacer por encima de la CP antes de agotarte.';
    } else {
      $('cp').innerHTML = `${fmtRitmo(1000 / cc.crit)}<small> /km</small>`;
      $('cp-d').textContent = `${fmt(cc.crit * 3.6, 1)} km/h. Según este modelo, lo que podrías sostener «sin límite de tiempo».`;
      $('wp').innerHTML = `${fmt(cc.res)}<small> m</small>`;
      $('wp-d').textContent = 'Metros que puedes correr por encima de la VC antes de agotarte.';
    }

    /* zonas */
    const lim = T_LIM.map(V);
    const ext = T_LIM.map(t => nivelExtrap(t, t0, t1));
    const ult = ZONAS.length - 1;
    $('th-kg').style.display = peso ? '' : 'none';
    $('zonas').innerHTML = ZONAS.map((z, i) => {
      const de = i === 0 ? null : lim[i - 1], a = i === ult ? null : lim[i];
      const nv = Math.max(i === 0 ? 0 : ext[i - 1], i === ult ? 0 : ext[i]);
      const cls = nv ? ' ext' + nv : '';
      let med, kg = '';
      if (bici) {
        med = de === null ? `< ${fmt(a)} W` : a === null ? `> ${fmt(de)} W` : `${fmt(de)}–${fmt(a)} W`;
        if (peso) kg = de === null ? `< ${fmt(a / peso, 2)}` : a === null ? `> ${fmt(de / peso, 2)}` : `${fmt(de / peso, 2)}–${fmt(a / peso, 2)}`;
      } else {
        med = de === null ? `más lento de ${fmtRitmo(1000 / a, true)}` : a === null ? `más rápido de ${fmtRitmo(1000 / de, true)}` : `${fmtRitmo(1000 / de)}–${fmtRitmo(1000 / a)} /km`;
      }
      let fc = '—';
      if (z.fc) {
        const [x, y] = z.fc;
        fc = fcmax ? (x === 0 ? `< ${fmt(y * fcmax)}` : `${fmt(x * fcmax)}–${fmt(y * fcmax)}`) + ' ppm'
                   : (x === 0 ? `< ${fmt(y * 100)}` : `${fmt(x * 100)}–${fmt(y * 100)}`) + ' %';
      }
      return `<tr class="z${i + 1}"><td><span class="chip">${i + 1}</span></td>`
        + `<td class="zn">${z.n}<small>lo que aguantas ${z.r}</small></td>`
        + `<td class="val${cls}">${med}</td>`
        + (peso ? `<td class="val${cls}">${kg}</td>` : '')
        + `<td class="gris">${fc}</td><td class="gris">${z.rpe}</td><td class="zd">${z.d}</td></tr>`;
    }).join('');
    $('n-zonas').textContent = 'Los límites son lo que tu curva estima que aguantarías durante 12 h, 4 h, 1 h, 15 min, 5 min y 30 s. Los de 12 h, 4 h y 30 s suelen quedar lejos de tus tests, así que esas zonas son las menos precisas (marcadas con · o ⚠).';
    $('n-fc').textContent = (fcmax ? 'FC en pulsaciones por minuto' : 'FC en % de tu FC máxima (escríbela arriba para verla en pulsaciones)')
      + '. Es una referencia general por porcentajes: no sale de tu curva y cambia con el calor, el cansancio y la duración del esfuerzo.';

    dibujarGrafica(pts, V, cc, cpOk, t0, t1);
    return { V, t0, t1 };
  }

  /* ---------- curva de potencia con las series y su RPE ---------- */
  const comparable = t => t >= RANGO.bici[0] && t <= RANGO.bici[1];
  function pintarSeries(curva) {
    const orden = enCurva;

    $('n-potencia').textContent = curva
      ? (orden.length
        ? 'La curva naranja es lo máximo que podrías sostener en cada duración. La morada es la potencia máxima que has conseguido en tus series para cada tiempo, y el número de cada punto es el RPE que le pusiste.'
        : 'La curva naranja es lo máximo que podrías sostener en cada duración. Apunta tus series en la cartela de arriba, pulsa «Actualizar curva» y aparecerán aquí con su RPE.')
      : (orden.length
        ? 'De momento solo se ve la curva de tus series, con su RPE en cada punto. Completa al menos dos esfuerzos máximos en «Tus esfuerzos» para ver también tu curva de potencias estimadas.'
        : 'Completa tus esfuerzos y tus series en las cartelas de arriba para ver aquí las dos curvas.');
    $('graf-rpe').innerHTML = '';
    if (curva || orden.length) dibujarPotencia(curva, orden);

    const conPct = curva && orden.some(s => comparable(s.t));
    $('tabla-series').innerHTML = !orden.length ? '' : `<thead><tr><th>Serie</th><th>Vatios máx.</th><th>RPE</th>${conPct ? '<th>% de tu máximo</th>' : ''}<th></th></tr></thead><tbody>`
      + orden.map(s => `<tr><td>${s.tipo}<small>${fmtDur(s.t)}</small></td><td>${fmt(s.w)} W</td><td>${s.rpe}</td>`
        + (conPct ? `<td>${comparable(s.t) ? fmt(s.w / curva.V(s.t) * 100) + ' %' : '—'}</td>` : '') + `<td><button type="button" class="serie-quitar" data-t="${s.t}" aria-label="Quitar de la curva ${s.tipo} ${fmtDur(s.t)}">${icono('papelera')}</button></td></tr>`).join('') + '</tbody>';
    const pasadas = conPct && orden.some(s => comparable(s.t) && s.w > curva.V(s.t) * 1.005);
    $('ley-series').textContent = !conPct ? '' : '«% de tu máximo» compara los vatios de la serie con lo máximo que tu curva estima para ese mismo tiempo.'
      + (pasadas ? ' Si una serie pasa del 100 %, tus esfuerzos máximos seguramente se han quedado cortos: conviene repetirlos.' : '')
      + (orden.some(s => !comparable(s.t)) ? ' Las series de menos de 1 minuto o más de 2 horas no se comparan.' : '');
    $('curva-borrar').style.display = orden.length ? '' : 'none';
    $('curva-deshacer').style.display = quitadas ? '' : 'none';
  }

  function dibujarPotencia(curva, orden) {
    const g = $('graf-rpe');
    const W = Math.max(300, Math.min(1000, Math.round(g.clientWidth) || 900));
    const estrecho = W < 600;
    const H = estrecho ? 340 : 440, ml = estrecho ? 42 : 66, mr = 14, mt = 24, mb = 52, iw = W - ml - mr, ih = H - mt - mb;
    const ts = orden.map(s => s.t);
    const tmin = Math.min(50, ...ts.map(t => t / 1.3)), tmax = Math.max(8400, ...ts.map(t => t * 1.1));
    const [c0, c1] = RANGO.bici;
    const X = t => ml + iw * Math.log(t / tmin) / Math.log(tmax / tmin);
    const vs = orden.map(s => s.w);
    if (curva) vs.push(curva.V(c0), curva.V(c1));
    const vmax = Math.max(...vs) * 1.08, vmin = Math.min(...vs) * 0.8;
    const paso = [25, 50, 100, 200, 500].find(p => (vmax - vmin) / p <= 8) || 500;
    const ymax = Math.ceil(vmax / paso) * paso, ymin = Math.max(0, Math.floor(vmin / paso) * paso);
    const Y = v => mt + ih * (1 - (v - ymin) / (ymax - ymin));

    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Curva de potencias estimadas y curva de tus series con su RPE">`;
    for (let v = ymin; v <= ymax + 1e-9; v += paso) {
      s += `<line class="g-rejilla" x1="${ml}" y1="${Y(v)}" x2="${W - mr}" y2="${Y(v)}"/><text class="g-texto" x="${ml - 8}" y="${Y(v) + 4}" text-anchor="end">${fmt(v)}</text>`;
    }
    let finMarca = -Infinity;
    for (const [t, n] of [[10, '10″'], [30, '30″'], [60, '1′'], [120, '2′'], [240, '4′'], [360, '6′'], [600, '10′'], [1200, '20′'], [1800, '30′'], [3600, '1 h'], [7200, '2 h'], [18000, '5 h'], [36000, '10 h']]) {
      if (t < tmin || t > tmax) continue;
      s += `<line class="g-rejilla" x1="${X(t)}" y1="${mt}" x2="${X(t)}" y2="${H - mb}" opacity=".6"/>`;
      if (X(t) - finMarca < 36) continue;
      finMarca = X(t);
      s += `<text class="g-texto" x="${X(t)}" y="${H - mb + 18}" text-anchor="${W - X(t) < 20 ? 'end' : 'middle'}">${n}</text>`;
    }
    s += `<text class="g-texto" x="${ml + iw / 2}" y="${H - 8}" text-anchor="middle">Duración</text><text class="g-texto" x="${ml - 8}" y="${mt - 10}" text-anchor="end">W</text>`;

    if (curva) {
      const camino = (a, b) => Array.from({ length: 121 }, (_, k) => { const t = a * (b / a) ** (k / 120); return `${k ? 'L' : 'M'}${X(t).toFixed(1)} ${Y(curva.V(t)).toFixed(1)}`; }).join(' ');
      s += `<path class="g-pl" d="${camino(c0, c1)}" stroke-width="2" opacity=".45"/><path class="g-pl" d="${camino(curva.t0, curva.t1)}" stroke-width="3"/>`;
      let finTexto = -Infinity;
      for (const [t] of DUR_TABLA.bici) {
        const x = X(t), y = Y(curva.V(t));
        s += `<circle class="g-est" cx="${x}" cy="${y}" r="5"/>`;
        // el vatiaje se escribe solo si no pisa la etiqueta anterior ni una serie (sigue estando al tocar y en la tabla)
        if (x - finTexto < 44 || orden.some(q => Math.abs(X(q.t) - x) < 34 && Math.abs(Y(q.w) - (y - 18)) < 24)) continue;
        finTexto = x;
        s += `<text class="g-est-texto" x="${x + 4}" y="${y - 13}" text-anchor="middle">${fmt(curva.V(t))}</text>`;
      }
    }
    s += `<line class="g-guia" y1="${mt}" y2="${H - mb}" style="display:none"/>`;
    if (orden.length > 1) s += `<path class="g-rpe" d="${orden.map((q, i) => `${i ? 'L' : 'M'}${X(q.t).toFixed(1)} ${Y(q.w).toFixed(1)}`).join(' ')}" stroke-width="2"/>`;
    for (const q of orden) s += `<circle class="g-rpe-punto" cx="${X(q.t)}" cy="${Y(q.w)}" r="13"/><text class="g-rpe-texto" x="${X(q.t)}" y="${Y(q.w) + 4.5}" text-anchor="middle">${q.rpe}</text>`;
    // vatios y RPE escritos bajo cada punto; si no caben, solo los vatios, y si tampoco, se ven al tocar y en la tabla
    let finSerie = ml;
    for (const q of orden) {
      const x = X(q.t) + 8, y = Y(q.w) + 30;
      const texto = [`${fmt(q.w)} W · RPE ${q.rpe}`, `${fmt(q.w)} W`].find(r => x - r.length * 7.2 > finSerie
        && !orden.some(o => o !== q && X(o.t) + 13 > x - r.length * 7.2 && X(o.t) - 13 < x && Math.abs(Y(o.w) - (y - 4)) < 19));
      if (!texto || y > H - mb - 4) continue;
      finSerie = x + 4;
      s += `<text class="g-est-texto" x="${x}" y="${y}" text-anchor="end">${texto}</text>`;
    }
    s += `<rect class="g-captura" x="${ml}" y="${mt}" width="${iw}" height="${ih}" fill="transparent"/></svg>`;

    const leyenda = (curva ? '<span><i></i>Potencias estimadas (W)</span>' : '') + (orden.length ? '<span><i class="l-rpe"></i>Potencia máxima en tus series, con su RPE</span>' : '');
    g.innerHTML = `<div class="leyenda-movil">${leyenda}</div>${s}<div class="tip"></div>`;

    const svg = g.querySelector('svg'), guia = g.querySelector('.g-guia'), tip = g.querySelector('.tip'), captura = g.querySelector('.g-captura');
    const mover = ev => {
      const r = svg.getBoundingClientRect(), esc = r.width / W;
      let x = (ev.clientX - r.left) / esc;
      const y = (ev.clientY - r.top) / esc;
      const dist = q => Math.hypot(X(q.t) - x, Y(q.w) - y);
      const cerca = orden.filter(q => dist(q) < 26).sort((a, b) => dist(a) - dist(b))[0];
      // todas las series dibujadas en ese mismo punto
      const juntas = cerca ? orden.filter(q => q.t === cerca.t && Math.abs(Y(q.w) - Y(cerca.w)) < 14) : [];
      const t = cerca ? cerca.t : tmin * (tmax / tmin) ** Math.min(1, Math.max(0, (x - ml) / iw));
      const lineas = juntas.map(q => `<div>${q.tipo} ${fmtDur(q.t)}: ${fmt(q.w)} W · RPE ${q.rpe}</div>`);
      if (curva && comparable(t)) lineas.push(`<div>Máximo estimado: ${fmt(curva.V(t))} W</div>`);
      if (!lineas.length) { ocultar(); return; }
      x = X(t);
      guia.setAttribute('x1', x); guia.setAttribute('x2', x); guia.style.display = '';
      tip.innerHTML = `<b>${fmtDur(t)}${curva && comparable(t) && nivelExtrap(t, curva.t0, curva.t1) ? ' · extrapolado' : ''}</b>${lineas.join('')}`;
      tip.style.display = 'block';
      const caja = g.getBoundingClientRect(), px = ev.clientX - caja.left, ancho = tip.offsetWidth;
      tip.style.left = Math.max(4, px + 14 + ancho > caja.width ? px - ancho - 14 : px + 14) + 'px';
      tip.style.top = Math.max(4, ev.clientY - caja.top - tip.offsetHeight - 16) + 'px';
    };
    const ocultar = () => { guia.style.display = 'none'; tip.style.display = 'none'; };
    captura.addEventListener('pointermove', mover);
    captura.addEventListener('pointerdown', mover);
    captura.addEventListener('pointerleave', ocultar);
  }

  /* ---------- gráfica SVG (colores del tema por CSS) ---------- */
  function dibujarGrafica(pts, V, cc, cpOk, t0, t1) {
    // se dibuja al ancho real del contenedor para que los textos se lean igual en el móvil
    const W = Math.max(320, Math.min(1000, Math.round($('graf').clientWidth) || 900));
    const estrecho = W < 600;
    const H = estrecho ? 340 : 440, ml = estrecho ? 46 : 66, mr = 10, mt = 18, mb = 52, iw = W - ml - mr, ih = H - mt - mb;
    const bici = modo === 'bici', tmin = bici ? 50 : 120, tmax = 43200, T = TXT[modo];
    const fPL = bici ? V : t => 1000 / V(t);
    const fCC = bici ? t => cc.crit + cc.res / t : t => 1000 / (cc.crit + cc.res / t);
    const yP = bici ? q => q.y : q => 1000 / q.y;
    const X = t => ml + iw * Math.log(t / tmin) / Math.log(tmax / tmin);

    let vmax = -Infinity, vmin = Infinity;
    for (let i = 0; i <= 100; i++) { const v = fPL(tmin * (tmax / tmin) ** (i / 100)); vmax = Math.max(vmax, v); vmin = Math.min(vmin, v); }
    for (const q of pts) { vmax = Math.max(vmax, yP(q)); vmin = Math.min(vmin, yP(q)); }
    let paso;
    if (bici) { vmax *= 1.12; vmin *= 0.92; paso = [25, 50, 100, 200].find(p => (vmax - vmin) / p <= 8) || 200; }
    else { vmax *= 1.04; vmin *= 0.9; paso = [5, 10, 15, 20, 30, 60, 90, 120].find(p => (vmax - vmin) / p <= 8) || 120; }
    const ymax = Math.ceil(vmax / paso) * paso, ymin = Math.max(0, Math.floor(vmin / paso) * paso);
    const Y = bici ? v => mt + ih * (1 - (v - ymin) / (ymax - ymin)) : v => mt + ih * ((v - ymin) / (ymax - ymin));

    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfica de tu curva de fatiga y del modelo de potencia crítica">`;
    s += `<rect class="g-franja" x="${X(t0)}" y="${mt}" width="${X(t1) - X(t0)}" height="${ih}"/>`;
    s += `<text class="g-franja-texto" x="${(X(t0) + X(t1)) / 2}" y="${mt + 14}" text-anchor="middle">TUS TESTS</text>`;
    for (let v = ymin; v <= ymax + 1e-9; v += paso) {
      s += `<line class="g-rejilla" x1="${ml}" y1="${Y(v)}" x2="${W - mr}" y2="${Y(v)}"/>`;
      s += `<text class="g-texto" x="${ml - 8}" y="${Y(v) + 4}" text-anchor="end">${bici ? fmt(v) : fmtRitmo(v)}</text>`;
    }
    const marcas = [[60, '1′'], [120, '2′'], [300, '5′'], [600, '10′'], [1200, '20′'], [2400, '40′'], [3600, '1 h'], [7200, '2 h'], [14400, '4 h'], [28800, '8 h'], [43200, '12 h']]
      .filter(([t]) => t >= tmin && (!estrecho || ![120, 2400, 7200, 28800].includes(t) || (!bici && t === 120)));
    for (const [t, n] of marcas) {
      s += `<line class="g-rejilla" x1="${X(t)}" y1="${mt}" x2="${X(t)}" y2="${H - mb}" opacity=".6"/>`;
      s += `<text class="g-texto" x="${X(t)}" y="${H - mb + 18}" text-anchor="middle">${n}</text>`;
    }
    s += `<text class="g-texto" x="${ml + iw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" letter-spacing="1">DURACIÓN (escala logarítmica)</text>`;
    if (!estrecho) s += `<text class="g-texto" transform="rotate(-90)" x="${-(mt + ih / 2)}" y="15" text-anchor="middle" font-size="11" letter-spacing="1">${T.ejeY}</text>`;

    const camino = (f, a, b) => {
      let d = '', dentro = false;
      for (let k = 0; k <= 180; k++) {
        const t = a * (b / a) ** (k / 180), v = f(t);
        if (!isFinite(v) || v > ymax || v < ymin) { dentro = false; continue; }
        d += `${dentro ? 'L' : 'M'}${X(t).toFixed(1)} ${Y(v).toFixed(1)} `;
        dentro = true;
      }
      return d;
    };
    if (cpOk) s += `<path class="g-cp" d="${camino(fCC, tmin, tmax)}" stroke-width="2" stroke-dasharray="7 6"/>`;
    s += `<path class="g-pl" d="${camino(fPL, tmin, tmax)}" stroke-width="2" opacity=".45"/>`;
    s += `<path class="g-pl" d="${camino(fPL, t0, t1)}" stroke-width="3.5"/>`;
    for (const q of pts) s += `<circle class="g-punto" cx="${X(q.t)}" cy="${Y(yP(q))}" r="6"/>`;

    const lx = Math.max(ml + 4, W - mr - 250), ly = bici ? mt + 26 : H - mb - (cpOk ? 72 : 48);
    if (!estrecho) {
      s += `<rect class="g-leyenda" x="${lx}" y="${ly}" width="242" height="${cpOk ? 62 : 38}" rx="10"/>`;
      s += `<line class="g-pl" x1="${lx + 12}" y1="${ly + 19}" x2="${lx + 40}" y2="${ly + 19}" stroke-width="3.5"/>`;
      s += `<text class="g-leyenda-texto" x="${lx + 48}" y="${ly + 23}">Tu curva de fatiga</text>`;
      if (cpOk) {
        s += `<line class="g-cp" x1="${lx + 12}" y1="${ly + 43}" x2="${lx + 40}" y2="${ly + 43}" stroke-width="2" stroke-dasharray="7 6"/>`;
        s += `<text class="g-leyenda-texto" x="${lx + 48}" y="${ly + 47}">Modelo ${bici ? 'potencia' : 'velocidad'} crítica</text>`;
      }
    }
    s += `<line class="g-guia" id="guia" x1="0" y1="${mt}" x2="0" y2="${H - mb}" style="display:none"/>`;
    s += `<rect id="captura" x="${ml}" y="${mt}" width="${iw}" height="${ih}" fill="transparent"/>`;
    s += '</svg>';

    const g = $('graf'), tip = $('tip');
    if (estrecho) {
      s += `<div class="leyenda-movil"><span><i class="l-pl"></i>Tu curva de fatiga</span>${cpOk ? `<span><i class="l-cp"></i>Modelo ${bici ? 'potencia' : 'velocidad'} crítica</span>` : ''}</div>`;
    }
    g.innerHTML = s;
    g.appendChild(tip);
    tip.style.display = 'none';
    const svg = g.querySelector('svg'), guia = $('guia');
    const mover = ev => {
      const rect = svg.getBoundingClientRect();
      const xs = (ev.clientX - rect.left) / (rect.width / W);
      const t = tmin * (tmax / tmin) ** Math.min(1, Math.max(0, (xs - ml) / iw));
      const lPL = bici ? `Tu curva: ${fmt(V(t))} W` : `Tu curva: ${fmtRitmo(1000 / V(t), true)}`;
      const lCC = !cpOk ? '' : bici ? `${T.crit}: ${fmt(cc.crit + cc.res / t)} W` : `${T.crit}: ${fmtRitmo(1000 / (cc.crit + cc.res / t), true)}`;
      guia.setAttribute('x1', xs); guia.setAttribute('x2', xs); guia.style.display = '';
      tip.innerHTML = `<b>${fmtDur(t)}${nivelExtrap(t, t0, t1) ? ' · extrapolado' : ''}</b><div>${lPL}</div>${lCC ? `<div>${lCC}</div>` : ''}`;
      tip.style.display = 'block';
      const caja = g.getBoundingClientRect();
      let px = ev.clientX - caja.left + 14;
      if (px > caja.width - 210) px = ev.clientX - caja.left - 210;
      tip.style.left = Math.max(4, px) + 'px';
      tip.style.top = Math.max(4, ev.clientY - caja.top - 64) + 'px';
    };
    const captura = $('captura');
    captura.addEventListener('pointermove', mover);
    captura.addEventListener('pointerdown', mover);
    captura.addEventListener('pointerleave', () => { guia.style.display = 'none'; tip.style.display = 'none'; });
  }

  /* ---------- deporte y controles ---------- */
  function pintarK() {
    const k = kModo[modo];
    $('k').value = k;
    $('k-val').textContent = fmt(k, 2) + (k === K_DEF[modo] ? ' (por defecto)' : '');
    $('k-nota').textContent = TXT[modo].kNota;
  }
  function aplicarModo(m) {
    modo = m;
    $('tab-bici').setAttribute('aria-selected', m === 'bici');
    $('tab-carrera').setAttribute('aria-selected', m === 'carrera');
    const T = TXT[m];
    $('inst').textContent = T.inst;
    $('caja-peso').style.display = m === 'bici' ? '' : 'none';
    $('caja-series').style.display = $('caja-potencia').style.display = m === 'bici' ? '' : 'none';
    $('t-est').textContent = T.tEst; $('t-cp').textContent = T.tCP;
    $('l-cp').textContent = T.lCP; $('l-wp').textContent = T.lWP;
    $('n-cp').textContent = T.nCP; $('n-graf').textContent = T.nGraf;
    $('th-med').textContent = T.med;
    document.querySelectorAll('.mag').forEach(e => { e.textContent = T.mag; });
    construirFilas(); pintarK(); calcular();
  }

  $('tab-bici').addEventListener('click', () => aplicarModo('bici'));
  $('tab-carrera').addEventListener('click', () => aplicarModo('carrera'));
  $('k').addEventListener('input', e => { kModo[modo] = parseFloat(e.target.value) || 0; pintarK(); calcular(); });
  $('k-reset').addEventListener('click', () => { kModo[modo] = K_DEF[modo]; pintarK(); calcular(); });
  $('peso').addEventListener('input', calcular);
  $('fcmax').addEventListener('input', calcular);
  $('ejemplo').addEventListener('click', () => {
    valores[modo] = {};
    EJEMPLO[modo].forEach((fila, i) => CAMPOS[modo].forEach((c, j) => { valores[modo][c + i] = fila[j]; }));
    if (modo === 'bici' && !$('peso').value) $('peso').value = 63;
    if (!$('fcmax').value) $('fcmax').value = 188;
    construirFilas(); calcular();
  });
  $('borrar').addEventListener('click', () => {
    valores[modo] = {}; $('peso').value = ''; $('fcmax').value = '';
    construirFilas(); calcular();
  });
  const alCambiarSerie = e => {
    const c = e.target.dataset.c;
    if (!c) return;
    series[e.target.closest('.serie-fila').dataset.i][c] = e.target.value;
    e.target.classList.remove('mal');
    pintarBotonEjemplo(); guardar(); pintarEstado();
  };
  $('series-filas').addEventListener('input', alCambiarSerie);
  $('series-filas').addEventListener('click', e => {
    const boton = e.target.closest('.serie-quitar');
    if (!boton) return;
    series.splice(boton.closest('.serie-fila').dataset.i, 1);
    if (!series.length) series = [serieVacia()];
    construirSeries(); guardar(); pintarEstado();
  });
  $('serie-mas').addEventListener('click', () => {
    series.push({ ...serieVacia(), tipo: series[series.length - 1].tipo });
    construirSeries(); guardar();
    $('series-filas').lastElementChild.querySelector('select').focus();
  });
  $('serie-ejemplo').addEventListener('click', () => {
    apuntarSeries(EJEMPLO_SERIES.map(q => ({ ...q, ejemplo: true })));
    repintarCurva();
    pintarEstado('Son series de ejemplo: se quitarán solas cuando apuntes la primera tuya.');
  });
  // tras quitar, deshacer o sincronizar: repinta la curva sin tocar lo que se esté escribiendo en la cartela
  const repintarCurva = () => { enCurva = leerSeriesLocales().series; calcular(); pintarBotonEjemplo(); pintarEstado(); };
  const quitarDeCurva = tiempos => { quitadas = quitarSeries(tiempos); repintarCurva(); avisarCambioNube(); };
  $('tabla-series').addEventListener('click', e => {
    const boton = e.target.closest('.serie-quitar');
    if (boton) quitarDeCurva([Number(boton.dataset.t)]);
  });
  $('curva-borrar').addEventListener('click', () => quitarDeCurva(enCurva.map(q => q.t)));
  $('curva-deshacer').addEventListener('click', () => { apuntarSeries(quitadas); quitadas = null; repintarCurva(); avisarCambioNube(); });
  $('serie-actualizar').addEventListener('click', pasarACurva);
  $('cambiar-tema').addEventListener('click', () => {
    const actual = localStorage.getItem(CLAVE_TEMA) || 'auto';
    localStorage.setItem(CLAVE_TEMA, TEMAS[(TEMAS.indexOf(actual) + 1) % TEMAS.length]);
    aplicarTema();
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', aplicarTema);

  let anchoPrevio = 0, espera = null;
  addEventListener('resize', () => {
    clearTimeout(espera);
    espera = setTimeout(() => { const a = $('graf').clientWidth; if (a && a !== anchoPrevio) { anchoPrevio = a; calcular(); } }, 150);
  });

  // «Volver» lleva a donde se vino: #app (app.html), #analisis (analisis.html) o, en la app instalada, a la app.
  (() => {
    const volver = document.querySelector('.marca .boton-texto');
    const instalada = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    const desde = location.hash === '#analisis' ? 'analisis' : (location.hash === '#app' || instalada) ? 'app' : null;
    if (desde === 'app') { volver.href = 'app.html'; volver.textContent = 'Volver a la app'; }
    if (desde === 'analisis') { volver.href = 'analisis.html'; volver.textContent = 'Volver al análisis'; }
  })();

  if (typeof insertarDefsIconos === 'function') insertarDefsIconos();
  ponerIconos();
  aplicarTema();
  migrarSeriesAntiguas();
  enCurva = leerSeriesLocales().series;
  cargar();
  construirSeries();
  pintarEstado();
  aplicarModo(modo);

  // cuenta: la curva se sincroniza al entrar, al volver a la página y tras cada cambio
  const pintarCuenta = html => { $('curva-cuenta').innerHTML = html; };
  const sinCuenta = 'Tu curva se guarda solo en este navegador. <a href="index.html">Entra en tu cuenta</a> para verla en todos tus dispositivos.';
  alTerminarSincronizacion = (r, error) => {
    if (r?.estado === 'sin-sesion') { pintarCuenta(sinCuenta); return; }
    if (r) repintarCurva();
    pintarCuenta(error || r?.errorSeries
      ? 'No se ha podido guardar en tu cuenta. Tu curva sigue en este navegador y se volverá a intentar.'
      : 'Tu curva está guardada en tu cuenta.');
  };
  if (nubeConfigurada()) {
    sincronizarYAvisar();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) avisarCambioNube(); });
  } else pintarCuenta('Tu curva se guarda solo en este navegador.');

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
