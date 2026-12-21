/* Gráficas de líneas sencillas en SVG, sin librerías.
   "filas" va día a día por calendario: los días sin registro llevan null y dejan hueco. */

let contadorGraficas = 0;

function graficaLineas(contenedor, filas, series, { min, max, lineaCero = false, franja = null, referencias = [] }) {
  if (!filas.length) {
    contenedor.innerHTML = '<p class="vacio">La gráfica aparecerá cuando registres días.</p>';
    return;
  }
  const W = 340, H = 196, izq = 30, der = 10, arr = 12, abj = 26;
  const ancho = W - izq - der, alto = H - arr - abj;
  const x = i => izq + (filas.length <= 1 ? ancho / 2 : (i * ancho) / (filas.length - 1));
  const y = v => arr + ((max - v) / (max - min)) * alto;
  const id = 'g' + (++contadorGraficas);

  let defs = '';
  let svg = '';

  // rejilla horizontal con etiquetas
  const paso = (max - min) / 4;
  for (let k = 0; k <= 4; k++) {
    const v = min + k * paso;
    const cero = lineaCero && Math.abs(v) < 1e-9;
    svg += `<line x1="${izq}" x2="${W - der}" y1="${y(v)}" y2="${y(v)}" class="rejilla${cero ? ' cero' : ''}"/>`;
    svg += `<text x="${izq - 6}" y="${y(v) + 3}" class="eje" text-anchor="end">${String(+v.toFixed(1)).replace('.', ',')}</text>`;
  }

  // fechas: primera, mitad y última
  if (filas.length) {
    const corta = f => f.slice(8, 10) + '/' + f.slice(5, 7);
    const marcas = filas.length === 1 ? [0] : filas.length > 2 ? [0, Math.floor((filas.length - 1) / 2), filas.length - 1] : [0, 1];
    marcas.forEach((i, k) => {
      const ancla = marcas.length === 1 ? 'middle' : k === 0 ? 'start' : k === marcas.length - 1 ? 'end' : 'middle';
      svg += `<text x="${x(i)}" y="${H - 8}" class="eje" text-anchor="${ancla}">${corta(filas[i].fecha)}</text>`;
    });
  }

  // franja de "lo normal": se sombrea entre los límites de cada día
  if (franja) {
    const tramos = [];
    let actual = null;
    filas.forEach((f, i) => {
      const lo = franja.inferior(f), hi = franja.superior(f);
      if (lo === null || hi === null) { actual = null; return; }
      if (!actual) { actual = []; tramos.push(actual); }
      actual.push([x(i), y(Math.max(min, Math.min(max, hi))), y(Math.max(min, Math.min(max, lo)))]);
    });
    tramos.forEach(t => {
      if (t.length === 1) t = [[t[0][0] - 3, t[0][1], t[0][2]], [t[0][0] + 3, t[0][1], t[0][2]]];
      const arriba = t.map(([px, hi], k) => (k ? 'L' : 'M') + px.toFixed(1) + ',' + hi.toFixed(1)).join('');
      const abajo = [...t].reverse().map(([px, , lo]) => 'L' + px.toFixed(1) + ',' + lo.toFixed(1)).join('');
      svg += `<path d="${arriba}${abajo}Z" class="franja"/>`;
    });
  }

  // líneas de referencia (umbrales)
  referencias.forEach(r => {
    if (r.valor < min || r.valor > max) return;
    svg += `<line x1="${izq}" x2="${W - der}" y1="${y(r.valor)}" y2="${y(r.valor)}" class="referencia"/>`;
    if (r.texto) svg += `<text x="${W - der - 2}" y="${y(r.valor) - 3}" class="eje" text-anchor="end">${r.texto}</text>`;
  });

  series.forEach((s, n) => {
    const tramos = [];
    let actual = null;
    filas.forEach((f, i) => {
      const v = f[s.clave];
      if (v === null || v === undefined) { actual = null; return; }
      if (!actual) { actual = []; tramos.push(actual); }
      actual.push([x(i), y(Math.max(min, Math.min(max, v)))]);
    });

    if (s.puntos) {
      filas.forEach((f, i) => {
        const v = f[s.clave];
        if (v === null || v === undefined) return;
        const color = s.colorPunto ? s.colorPunto(v) : s.color;
        svg += `<circle cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="${s.colorPunto ? 2.7 : 2}" fill="${color}" opacity=".9"/>`;
      });
      return;
    }
    if (s.area) {
      const base = y(lineaCero ? 0 : min);
      defs += `<linearGradient id="${id}a${n}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${s.color}" stop-opacity=".32"/><stop offset="1" stop-color="${s.color}" stop-opacity="0"/></linearGradient>`;
      tramos.filter(t => t.length > 1).forEach(t => {
        const d = t.map(([px, py], k) => (k ? 'L' : 'M') + px.toFixed(1) + ',' + py.toFixed(1)).join('');
        svg += `<path d="${d}L${t[t.length - 1][0].toFixed(1)},${base}L${t[0][0].toFixed(1)},${base}Z" fill="url(#${id}a${n})"/>`;
      });
    }
    tramos.forEach(t => {
      if (t.length === 1) {
        svg += `<circle cx="${t[0][0].toFixed(1)}" cy="${t[0][1].toFixed(1)}" r="2.4" fill="${s.color}"/>`;
        return;
      }
      const d = t.map(([px, py], k) => (k ? 'L' : 'M') + px.toFixed(1) + ',' + py.toFixed(1)).join('');
      svg += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${s.grosor || 2.2}" stroke-linejoin="round" stroke-linecap="round"${s.discontinua ? ' stroke-dasharray="4 4"' : ''}/>`;
    });
  });

  const leyenda = series.map(s =>
    `<span><i class="${s.puntos ? 'punto' : ''}" style="background:${s.colorPunto ? 'linear-gradient(90deg,#dc2626,#eab308,#059669)' : s.color}"></i>${s.nombre}</span>`).join('') +
    (franja ? `<span><i class="franja-muestra"></i>${franja.nombre}</span>` : '');
  contenedor.innerHTML =
    `<svg viewBox="0 0 ${W} ${H}" class="grafica" role="img"><defs>${defs}</defs>${svg}</svg>` +
    `<div class="leyenda">${leyenda}</div>`;
}
