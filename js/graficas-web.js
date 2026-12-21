/*
 * GRÁFICAS DE LA WEB DE ANÁLISIS
 * SVG propio, sin librerías. Se adaptan al ancho de la pantalla y, al pasar el
 * ratón (o el dedo), muestran una línea vertical y una ficha con los datos.
 *
 * graficaTiempo(contenedor, opciones): eje X = días o semanas (columnas iguales).
 *   capas: franja | area | linea | puntos | barras (apiladas) | marcas | referencia
 * barrasHorizontales(contenedor, filas): lista de barras con su etiqueta y valor.
 */

const COLORES_FASE = { base: '#7cc4f2', especifica: '#f6c445', competicion: '#f59a9a' };
const NOMBRE_FASE = { base: 'Base', especifica: 'Específica', competicion: 'Competición' };

let fichaGrafica = null;
function ficha() {
  if (!fichaGrafica) {
    fichaGrafica = document.createElement('div');
    fichaGrafica.className = 'ficha-grafica';
    fichaGrafica.hidden = true;
    document.body.appendChild(fichaGrafica);
  }
  return fichaGrafica;
}

const fmt = (v, dec = 1) => (v === null || v === undefined || Number.isNaN(v)) ? '–' :
  Number(v).toLocaleString('es-ES', { minimumFractionDigits: 0, maximumFractionDigits: dec });

/* Junta los valores en tramos de línea. Los huecos cortos (hasta "unir" columnas
   sin dato, p. ej. días sin apuntar) se cruzan; los largos cortan la línea. */
function tramosDe(valores, x, y, unir = 0) {
  const tramos = [];
  let actual = null, vacios = 0;
  valores.forEach((v, i) => {
    if (v === null || v === undefined || Number.isNaN(v)) {
      vacios++;
      if (vacios > unir) actual = null;
      return;
    }
    vacios = 0;
    if (!actual) { actual = []; tramos.push(actual); }
    actual.push([x(i), y(v)]);
  });
  return tramos;
}
const rutaDe = t => t.map(([px, py], k) => (k ? 'L' : 'M') + px.toFixed(1) + ',' + py.toFixed(1)).join('');

function graficaTiempo(cont, o) {
  cont._pintar = () => graficaTiempo(cont, o);
  const n = o.n;
  if (!n) { cont.innerHTML = '<p class="vacio">Sin datos en este periodo.</p>'; return; }
  const W = Math.max(300, Math.floor(cont.clientWidth || 600));
  const H = o.alto || 250;
  const conFases = Array.isArray(o.fases) && o.fases.some(Boolean);
  const e2 = o.eje2 || null; // segundo eje Y (a la derecha), p. ej. para el delta
  const izq = 40, der = e2 ? 40 : 12, arr = 12, abj = conFases ? 46 : 28;
  const ancho = W - izq - der, alto = H - arr - abj;
  const banda = ancho / n;
  const x = i => izq + (i + 0.5) * banda;
  const { min, max } = o;
  const y = v => arr + ((max - Math.max(min, Math.min(max, v))) / (max - min)) * alto;
  const y2 = e2 ? v => arr + ((e2.max - Math.max(e2.min, Math.min(e2.max, v))) / (e2.max - e2.min)) * alto : y;
  let svg = '';
  if (e2) (e2.ticks || [e2.min, 0, e2.max]).forEach(v => {
    svg += `<text x="${W - der + 6}" y="${y2(v) + 4}" class="eje" text-anchor="start"${e2.color ? ` style="fill:${e2.color}"` : ''}>${(e2.formato || fmt)(v)}</text>`;
  });

  // rejilla y eje Y
  const ticks = o.ticksY || [0, 1, 2, 3, 4].map(k => min + (k * (max - min)) / 4);
  ticks.forEach(v => {
    const cero = o.lineaCero && Math.abs(v) < 1e-9;
    svg += `<line x1="${izq}" x2="${W - der}" y1="${y(v)}" y2="${y(v)}" class="rejilla${cero ? ' cero' : ''}"/>`;
    svg += `<text x="${izq - 7}" y="${y(v) + 4}" class="eje" text-anchor="end">${(o.formatoY || fmt)(v)}</text>`;
  });

  // eje X: unas 6–8 etiquetas repartidas
  const cada = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(ancho / 80))));
  for (let i = 0; i < n; i += cada) {
    const t = o.etiquetaX(i);
    if (t) svg += `<text x="${x(i)}" y="${arr + alto + 18}" class="eje" text-anchor="middle">${t}</text>`;
  }

  // franja de fases bajo el eje X
  if (conFases) {
    const yF = arr + alto + 26;
    let inicio = 0;
    for (let i = 1; i <= n; i++) {
      if (i < n && o.fases[i] === o.fases[inicio]) continue;
      const f = o.fases[inicio];
      if (f) {
        const x0 = izq + inicio * banda, w = (i - inicio) * banda;
        svg += `<rect x="${(x0 + 1).toFixed(1)}" y="${yF}" width="${Math.max(1, w - 2).toFixed(1)}" height="15" rx="4" fill="${COLORES_FASE[f]}"/>`;
        if (w > 64) svg += `<text x="${(x0 + w / 2).toFixed(1)}" y="${yF + 11}" class="eje eje-fase" text-anchor="middle">${NOMBRE_FASE[f]}</text>`;
      }
      inicio = i;
    }
  }

  const leyenda = [];
  o.capas.forEach((c, n2) => {
    if (c.tipo === 'franja') {
      const tramos = [];
      let actual = null, vacios = 0;
      c.inferior.forEach((lo, i) => {
        const hi = c.superior[i];
        if (lo === null || hi === null || lo === undefined || hi === undefined) {
          if (++vacios > (o.unirHuecos || 0)) actual = null;
          return;
        }
        vacios = 0;
        if (!actual) { actual = []; tramos.push(actual); }
        actual.push([x(i), y(hi), y(lo)]);
      });
      tramos.forEach(t => {
        if (t.length === 1) t = [[t[0][0] - banda / 2, t[0][1], t[0][2]], [t[0][0] + banda / 2, t[0][1], t[0][2]]];
        const a = t.map(([px, hi], k) => (k ? 'L' : 'M') + px.toFixed(1) + ',' + hi.toFixed(1)).join('');
        const b = [...t].reverse().map(([px, , lo]) => 'L' + px.toFixed(1) + ',' + lo.toFixed(1)).join('');
        svg += `<path d="${a}${b}Z" class="franja"/>`;
      });
      if (c.nombre) leyenda.push(`<span><i class="franja-muestra"></i>${c.nombre}</span>`);
    }
    if (c.tipo === 'area') {
      const base = y(c.base ?? 0);
      tramosDe(c.valores, x, y, o.unirHuecos || 0).filter(t => t.length > 1).forEach(t => {
        svg += `<path d="${rutaDe(t)}L${t[t.length - 1][0].toFixed(1)},${base}L${t[0][0].toFixed(1)},${base}Z" fill="${c.color}" opacity="${c.opacidad ?? 0.22}"/>`;
      });
      if (c.nombre) leyenda.push(`<span><i style="background:${c.color};opacity:.5"></i>${c.nombre}</span>`);
    }
    if (c.tipo === 'linea') {
      tramosDe(c.valores, x, c.eje2 ? y2 : y, o.unirHuecos || 0).forEach(t => {
        if (t.length === 1) { svg += `<circle cx="${t[0][0].toFixed(1)}" cy="${t[0][1].toFixed(1)}" r="2.5" fill="${c.color}"/>`; return; }
        svg += `<path d="${rutaDe(t)}" fill="none" stroke="${c.color}" stroke-width="${c.grosor || 2}" stroke-linejoin="round" stroke-linecap="round"${c.discontinua ? ' stroke-dasharray="5 4"' : ''}/>`;
      });
      if (c.nombre) leyenda.push(`<span><i class="linea${c.discontinua ? ' discontinua' : ''}" style="--c:${c.color}"></i>${c.nombre}</span>`);
    }
    if (c.tipo === 'puntos') {
      const r = Math.max(2, Math.min(4, banda * 0.32));
      c.valores.forEach((v, i) => {
        if (v === null || v === undefined) return;
        svg += `<circle cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="${r.toFixed(1)}" fill="${c.colores ? c.colores[i] : c.color}" class="punto-dato"/>`;
      });
      if (c.nombre) leyenda.push(`<span><i class="punto" style="background:${c.muestra || c.color}"></i>${c.nombre}</span>`);
    }
    if (c.tipo === 'barras') {
      const anchoBarra = Math.max(2, Math.min(38, banda * 0.72));
      for (let i = 0; i < n; i++) {
        let acumulado = 0;
        const segmentos = c.pilas.map(p => ({ p, v: p.valores[i] || 0 })).filter(s => s.v > 0);
        segmentos.forEach((s, k) => {
          const y0 = y(acumulado), y1 = y(acumulado + s.v);
          acumulado += s.v;
          const arriba = k === segmentos.length - 1;
          const hueco = k > 0 ? 2 : 0; // separación de 2 px entre segmentos
          const h = Math.max(0.8, y0 - y1 - hueco);
          const radio = arriba ? Math.min(4, anchoBarra / 2, h) : 0;
          const xb = x(i) - anchoBarra / 2;
          svg += radio
            ? `<path d="M${xb.toFixed(1)},${(y1 + h).toFixed(1)}V${(y1 + radio).toFixed(1)}Q${xb.toFixed(1)},${y1.toFixed(1)} ${(xb + radio).toFixed(1)},${y1.toFixed(1)}H${(xb + anchoBarra - radio).toFixed(1)}Q${(xb + anchoBarra).toFixed(1)},${y1.toFixed(1)} ${(xb + anchoBarra).toFixed(1)},${(y1 + radio).toFixed(1)}V${(y1 + h).toFixed(1)}Z" fill="${s.p.color}"/>`
            : `<rect x="${xb.toFixed(1)}" y="${y1.toFixed(1)}" width="${anchoBarra.toFixed(1)}" height="${h.toFixed(1)}" fill="${s.p.color}"/>`;
        });
      }
      c.pilas.forEach(p => { if (!c.sinLeyenda) leyenda.push(`<span><i style="background:${p.color}"></i>${p.nombre}</span>`); });
    }
    if (c.tipo === 'marcas') {
      const w = Math.max(6, Math.min(46, banda * 0.9));
      c.valores.forEach((v, i) => {
        if (v === null || v === undefined) return;
        svg += `<line x1="${(x(i) - w / 2).toFixed(1)}" x2="${(x(i) + w / 2).toFixed(1)}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="${c.color}" stroke-width="2.5" stroke-linecap="round"/>`;
      });
      if (c.nombre) leyenda.push(`<span><i class="linea" style="--c:${c.color}"></i>${c.nombre}</span>`);
    }
    if (c.tipo === 'referencia') {
      const yr = c.eje2 ? y2 : y;
      svg += `<line x1="${izq}" x2="${W - der}" y1="${yr(c.valor)}" y2="${yr(c.valor)}" class="referencia"${c.color ? ` style="stroke:${c.color}"` : ''}/>`;
      if (c.texto) svg += `<text x="${W - der - 2}" y="${yr(c.valor) - 5}" class="eje" text-anchor="end"${c.color ? ` style="fill:${c.color}"` : ''}>${c.texto}</text>`;
    }
  });
  if (conFases) leyenda.push(`<span><i style="background:linear-gradient(90deg,${COLORES_FASE.base},${COLORES_FASE.especifica},${COLORES_FASE.competicion})"></i>Fase</span>`);

  cont.innerHTML =
    `<div class="lienzo"><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="grafica-web" role="img" aria-label="${o.titulo || ''}">
      <g class="cursor" visibility="hidden"><rect class="cursor-banda" y="${arr}" height="${alto}" width="${banda.toFixed(1)}"/><line class="cursor-linea" y1="${arr}" y2="${arr + alto}"/></g>
      ${svg}
      <rect class="captura" x="${izq}" y="${arr}" width="${ancho}" height="${alto + (conFases ? 42 : 20)}" fill="transparent"/>
    </svg></div>` +
    (leyenda.length > 1 || o.leyendaSiempre ? `<div class="leyenda">${leyenda.join('')}</div>` : '');

  // ficha al pasar el ratón
  const lienzo = cont.querySelector('svg');
  const cursor = lienzo.querySelector('.cursor');
  const mover = ev => {
    const caja = lienzo.getBoundingClientRect();
    const mx = (ev.clientX - caja.left) * (W / caja.width);
    const i = Math.floor((mx - izq) / banda);
    if (i < 0 || i >= n) return ocultar();
    const html = o.tooltip ? o.tooltip(i) : null;
    if (!html) return ocultar();
    cursor.setAttribute('visibility', 'visible');
    cursor.querySelector('.cursor-banda').setAttribute('x', (izq + i * banda).toFixed(1));
    cursor.querySelector('.cursor-linea').setAttribute('x1', x(i).toFixed(1));
    cursor.querySelector('.cursor-linea').setAttribute('x2', x(i).toFixed(1));
    const f = ficha();
    f.innerHTML = html;
    f.hidden = false;
    const fw = f.offsetWidth, fh = f.offsetHeight;
    let left = ev.clientX + 16, top = ev.clientY - fh - 12;
    if (left + fw > innerWidth - 8) left = ev.clientX - fw - 16;
    if (top < 8) top = ev.clientY + 16;
    f.style.left = Math.max(8, left) + 'px';
    f.style.top = top + 'px';
  };
  const ocultar = () => { cursor.setAttribute('visibility', 'hidden'); ficha().hidden = true; };
  const captura = lienzo.querySelector('.captura');
  captura.addEventListener('pointermove', mover);
  captura.addEventListener('pointerdown', mover);
  captura.addEventListener('pointerleave', ocultar);
}

/* Ficha al pasar el ratón (o tocar) por los elementos con data-i dentro de cont. */
function fichaEn(cont, html) {
  const mover = ev => {
    const el = ev.target.closest('[data-i]');
    if (!el || !cont.contains(el)) return ocultar();
    const contenido = html(el.dataset.i);
    if (!contenido) return ocultar();
    const f = ficha();
    f.innerHTML = contenido;
    f.hidden = false;
    const fw = f.offsetWidth, fh = f.offsetHeight;
    let left = ev.clientX + 16, top = ev.clientY - fh - 12;
    if (left + fw > innerWidth - 8) left = ev.clientX - fw - 16;
    if (top < 8) top = ev.clientY + 16;
    f.style.left = Math.max(8, left) + 'px';
    f.style.top = top + 'px';
  };
  const ocultar = () => { ficha().hidden = true; };
  if (cont._fichaEn) return; // los manejadores se ponen una vez; html se lee de cont._html
  cont._fichaEn = true;
  cont._html = html;
  cont.addEventListener('pointermove', ev => { html = cont._html; mover(ev); });
  cont.addEventListener('pointerdown', ev => { html = cont._html; mover(ev); });
  cont.addEventListener('pointerleave', ocultar);
}
function ponerFicha(cont, html) { cont._html = html; fichaEn(cont, html); }

/* filas: [{ nombre, valor, color, texto, objetivo (0–max, opcional), detalle }] */
function barrasHorizontales(cont, filas, { max = null, nombreObjetivo = 'Objetivo' } = {}) {
  if (!filas.length) { cont.innerHTML = '<p class="vacio">Sin datos en este periodo.</p>'; return; }
  const tope = max ?? Math.max(...filas.map(f => Math.max(f.valor, f.objetivo || 0)), 1);
  const hayObjetivo = filas.some(f => f.objetivo !== undefined && f.objetivo !== null);
  cont.innerHTML = `<ul class="barras-h">${filas.map(f => `
    <li title="${f.detalle || ''}">
      <span class="bh-nombre">${f.nombre}</span>
      <span class="bh-pista">
        <span class="bh-barra" style="width:${(100 * f.valor / tope).toFixed(1)}%;background:${f.color}"></span>
        ${f.objetivo !== undefined && f.objetivo !== null ? `<span class="bh-objetivo" style="left:${(100 * f.objetivo / tope).toFixed(1)}%"></span>` : ''}
      </span>
      <span class="bh-valor">${f.texto}</span>
    </li>`).join('')}</ul>` +
    (hayObjetivo ? `<div class="leyenda"><span><i class="objetivo-muestra"></i>${nombreObjetivo}</span></div>` : '');
}

let temporizadorRedimension = null;
addEventListener('resize', () => {
  clearTimeout(temporizadorRedimension);
  temporizadorRedimension = setTimeout(() => {
    document.querySelectorAll('.grafica-contenedor').forEach(c => c._pintar?.());
  }, 150);
});
