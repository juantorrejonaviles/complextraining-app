/* Calculadora de ley de potencias (calculadora.html).

   Modelo principal: rendimiento = A · t^B (ajuste por mínimos cuadrados en logaritmos).
   - Ciclismo: rendimiento = potencia (W). Carrera: velocidad (m/s), que se muestra como ritmo.
   - Más allá del test más largo se puede restar una fatiga extra K al exponente, de forma progresiva
     (K_DEF: 0 en ciclismo, 0,06 en carrera). Se ve y se cambia en «Ajustes avanzados».
   - Calidad: con 3 o más esfuerzos se mira cuánto se separa cada uno de la curva (residuos).
   - Modelo de comparación: potencia crítica de 2 parámetros (recta trabajo–tiempo).
   - Zonas: los límites son lo que la curva estima para 12 h, 4 h, 1 h, 15′, 5′ y 30″ (7 zonas, como en la app).
   Nada se envía a ningún servidor; los datos se guardan solo en este navegador (CALC_CLAVE). */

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
  const T_MIN = 240, T_MAX = 36000;            // duraciones válidas: 4 min – 10 h
  const DUR_TABLA = [[300, '5′'], [600, '10′'], [1200, '20′'], [1800, '30′'], [3600, '1 h'], [7200, '2 h'], [10800, '3 h'], [18000, '5 h'], [28800, '8 h']];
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
      inst: 'Duración y potencia media de cada esfuerzo máximo, de 4 minutos a 10 horas. Los dos primeros son obligatorios.',
      cab: ['', 'Minutos', 'Segundos', 'Vatios'], mag: 'potencia',
      tEst: 'Potencias estimadas', tCP: 'Tu CP y tu W′', lCP: 'Potencia crítica (CP)', lWP: 'W′ (reserva de trabajo)',
      nCP: 'Modelo clásico de 2 parámetros (recta trabajo–tiempo) con tus mismos esfuerzos. Funciona bien entre 2 y 20 minutos; fuera de ahí, tómalo como orientativo.',
      nGraf: 'Entre 10 y 20 minutos las dos curvas casi coinciden. Al alargar, la de potencia crítica se aplana hacia la CP y la ley de potencias sigue bajando, que es lo que pasa en la realidad. La franja es el rango de tus tests; fuera de ella la curva es más clara porque es una extrapolación.',
      med: 'Potencia', ejeY: 'POTENCIA (W)', crit: 'Potencia crítica',
      kNota: 'En ciclismo no se aplica por defecto (0,00). Súbelo si en pruebas muy largas sueles quedarte por debajo de lo estimado.'
    },
    carrera: {
      inst: 'Distancia y tiempo de cada esfuerzo máximo (una carrera o un test cronometrado), de 4 minutos a 10 horas. Los dos primeros son obligatorios.',
      cab: ['', 'Metros', 'Minutos', 'Segundos'], mag: 'velocidad',
      tEst: 'Ritmos estimados', tCP: 'Tu VC y tu D′', lCP: 'Velocidad crítica (VC)', lWP: 'D′ (reserva de distancia)',
      nCP: 'Modelo clásico de 2 parámetros (recta distancia–tiempo) con tus mismos esfuerzos. Funciona bien entre 2 y 20 minutos; fuera de ahí, tómalo como orientativo.',
      nGraf: 'Entre 10 y 20 minutos las dos curvas casi coinciden. Al alargar, la de velocidad crítica se aplana hacia la VC y la ley de potencias sigue empeorando el ritmo, que es lo que pasa en la realidad. La franja es el rango de tus tests; fuera de ella la curva es más clara porque es una extrapolación.',
      med: 'Ritmo /km', ejeY: 'RITMO (min/km) · más rápido arriba', crit: 'Velocidad crítica',
      kNota: 'En carrera, 0,06 por defecto: más allá de tu test más largo la pérdida por duplicación sube unos 4 puntos, poco a poco, por el impacto y el daño muscular. Ponlo a 0 para extrapolar sin corrección.'
    }
  };
  const EJEMPLO = { bici: [[5, 0, 532], [12, 0, 488], [35, 0, 441]], carrera: [[3000, 11, 30], [10000, 41, 20], [21097, 91, 30]] };
  const CAMPOS = { bici: ['min', 'seg', 'pot'], carrera: ['met', 'min', 'seg'] };
  const ATRIB = { min: [0, 600, 'min'], seg: [0, 59, 'seg'], pot: [1, 2500, 'W'], met: [0, 300000, 'm'] };

  /* ---------- estado (se guarda en este navegador) ---------- */
  let modo = 'bici';
  const kModo = { ...K_DEF };
  let valores = { bici: {}, carrera: {} };

  function guardar() {
    try { localStorage.setItem(CALC_CLAVE, JSON.stringify({ modo, k: kModo, v: valores, peso: $('peso').value, fc: $('fcmax').value })); } catch { /* sin almacenamiento */ }
  }
  function cargar() {
    try {
      const s = JSON.parse(localStorage.getItem(CALC_CLAVE) || 'null');
      if (!s) return;
      if (s.modo === 'bici' || s.modo === 'carrera') modo = s.modo;
      for (const m of ['bici', 'carrera']) { const x = parseFloat(s.k?.[m]); if (x >= 0 && x <= K_MAX) kModo[m] = x; }
      if (s.v) valores = { bici: s.v.bici || {}, carrera: s.v.carrera || {} };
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
      if (t < T_MIN || t > T_MAX) { ojo.push(et + `la duración tiene que estar entre 4 minutos y 10 horas (has puesto ${fmtDur(t)}). No se usa en el cálculo.`); eMin.classList.add('mal'); continue; }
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
  function pintarAvisos(err, ojo, nota) {
    const caja = $('avisos');
    caja.innerHTML = '';
    const poner = (lista, clase) => lista.forEach(t => { const d = document.createElement('div'); d.className = clase; d.textContent = t; caja.appendChild(d); });
    poner(err, 'error'); poner(ojo, 'ojo'); poner(nota, 'nota');
  }

  function calcular() {
    guardar();
    const { pts, err, ojo } = leerPuntos();
    const res = $('res');
    if (err.length || pts.length < 2) {
      const nota = [];
      if (!err.length && pts.length === 1) nota.push('Añade al menos otro esfuerzo (mínimo 2) para calcular tu curva.');
      else if (!err.length && !ojo.length) nota.push('Escribe tus esfuerzos o pulsa «Cargar ejemplo» para ver cómo funciona.');
      pintarAvisos(err, ojo, nota);
      res.classList.add('apagado');
      return;
    }
    const pl = ajustePL(pts);
    if (!(pl.B < 0)) {
      pintarAvisos(['Con estos datos tu rendimiento no baja al alargar la duración, así que no se puede calcular una curva de fatiga. Revisa los esfuerzos.'], ojo, []);
      res.classList.add('apagado');
      return;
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
    for (const [t, n] of DUR_TABLA) {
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
  }

  /* ---------- gráfica SVG (colores del tema por CSS) ---------- */
  function dibujarGrafica(pts, V, cc, cpOk, t0, t1) {
    // se dibuja al ancho real del contenedor para que los textos se lean igual en el móvil
    const W = Math.max(320, Math.min(1000, Math.round($('graf').clientWidth) || 900));
    const estrecho = W < 600;
    const H = estrecho ? 340 : 440, ml = estrecho ? 46 : 66, mr = 10, mt = 18, mb = 52, iw = W - ml - mr, ih = H - mt - mb;
    const tmin = 120, tmax = 43200, bici = modo === 'bici', T = TXT[modo];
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

    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfica de tu ley de potencias y del modelo de potencia crítica">`;
    s += `<rect class="g-franja" x="${X(t0)}" y="${mt}" width="${X(t1) - X(t0)}" height="${ih}"/>`;
    s += `<text class="g-franja-texto" x="${(X(t0) + X(t1)) / 2}" y="${mt + 14}" text-anchor="middle">TUS TESTS</text>`;
    for (let v = ymin; v <= ymax + 1e-9; v += paso) {
      s += `<line class="g-rejilla" x1="${ml}" y1="${Y(v)}" x2="${W - mr}" y2="${Y(v)}"/>`;
      s += `<text class="g-texto" x="${ml - 8}" y="${Y(v) + 4}" text-anchor="end">${bici ? fmt(v) : fmtRitmo(v)}</text>`;
    }
    const marcas = [[120, '2′'], [300, '5′'], [600, '10′'], [1200, '20′'], [2400, '40′'], [3600, '1 h'], [7200, '2 h'], [14400, '4 h'], [28800, '8 h'], [43200, '12 h']]
      .filter(([t]) => !estrecho || ![2400, 7200, 28800].includes(t));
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
      s += `<text class="g-leyenda-texto" x="${lx + 48}" y="${ly + 23}">Ley de potencias (tu curva)</text>`;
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
      s += `<div class="leyenda-movil"><span><i class="l-pl"></i>Ley de potencias (tu curva)</span>${cpOk ? `<span><i class="l-cp"></i>Modelo ${bici ? 'potencia' : 'velocidad'} crítica</span>` : ''}</div>`;
    }
    g.innerHTML = s;
    g.appendChild(tip);
    tip.style.display = 'none';
    const svg = g.querySelector('svg'), guia = $('guia');
    const mover = ev => {
      const rect = svg.getBoundingClientRect();
      const xs = (ev.clientX - rect.left) / (rect.width / W);
      const t = tmin * (tmax / tmin) ** Math.min(1, Math.max(0, (xs - ml) / iw));
      const lPL = bici ? `Ley de potencias: ${fmt(V(t))} W` : `Ley de potencias: ${fmtRitmo(1000 / V(t), true)}`;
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
  cargar();
  aplicarModo(modo);
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
