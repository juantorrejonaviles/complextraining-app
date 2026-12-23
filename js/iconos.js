/* Iconos propios en SVG (trazo fino, sin librerías). Cada función devuelve el SVG como texto. */

const TRAZOS = {
  // entrenos
  descanso:     '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.8 6.8 0 0 0 10.5 10.5z"/><path d="M17 3.5v3M15.5 5h3" />',
  recuperacion: '<path d="M3 8.5c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/><path d="M3 14c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/><path d="M3 19.5c2-2 4-2 6 0s4 2 6 0 4-2 6 0" opacity=".45"/>',
  fondo:        '<path d="M2.5 19.5 9 8.5l4.2 6.4 2.8-3.9 5.5 8.5z"/><path d="M9 8.5 10.6 11"/><circle cx="17.5" cy="5.5" r="1.8"/>',
  tempo:        '<path d="M3.5 17.5a8.5 8.5 0 1 1 17 0"/><path d="M12 17.5l4.2-5.2"/><circle cx="12" cy="17.5" r="1.4"/><path d="M6.2 11.7l1.2 1M12 9v1.6M17.8 11.7l-1.2 1"/>',
  series:       '<path d="M13.5 2.5 4.5 14h7l-1 7.5 9-11.5h-7z"/>',
  // interfaz
  hoy:          '<rect x="3.5" y="5" width="17" height="15.5" rx="3.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/><circle cx="12" cy="15" r="1.6" fill="currentColor"/>',
  historico:    '<path d="M4 4.5v15h16"/><path d="M7.5 15l3.5-4.5 3 3 5-6.5"/>',
  bandera:      '<path d="M5.5 21V4"/><path d="M5.5 4.5h11.5l-2.3 4 2.3 4H5.5"/>',
  campana:      '<path d="M6 16.5v-5a6 6 0 0 1 12 0v5l1.8 2H4.2z"/><path d="M10 20.5a2.1 2.1 0 0 0 4 0"/>',
  escudo:       '<path d="M12 3l7.5 3v5.6c0 4.6-3.2 8-7.5 9.4-4.3-1.4-7.5-4.8-7.5-9.4V6z"/><path d="M8.8 12.2l2.2 2.2 4.4-4.6"/>',
  descargar:    '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 20h14"/>',
  subir:        '<path d="M12 20V9M7.5 13.5 12 9l4.5 4.5M5 4h14"/>',
  lapiz:        '<path d="M4.5 19.5l1-4.2L16 4.8a2.1 2.1 0 0 1 3 3L8.6 18.4z"/><path d="M14.5 6.3l3 3"/>',
  papelera:     '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/><path d="M10.3 11v5.5M13.7 11v5.5"/>',
  check:        '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  aviso:        '<path d="M12 3.5 21.5 20h-19z"/><path d="M12 10v4.5"/><circle cx="12" cy="17.2" r=".9" fill="currentColor"/>',
  subiendo:     '<path d="M4 17 10 11l3.5 3.5L20 8"/><path d="M14.5 8H20v5.5"/>',
  bajando:      '<path d="M4 7l6 6 3.5-3.5L20 16"/><path d="M14.5 16H20v-5.5"/>',
  pulso:        '<path d="M2.5 12.5h4l2-5 3.5 10 2.5-7 1.6 2h5.4"/>',
  chevron:      '<path d="M9 6l6 6-6 6"/>',
  interrogacion: '<circle cx="12" cy="12" r="9.3"/><path d="M9.4 9.4a2.7 2.7 0 0 1 5.2.9c0 1.8-2.6 2.3-2.6 3.9"/><circle cx="12" cy="17.2" r=".6" fill="currentColor"/>',
  info:         '<circle cx="12" cy="12" r="9.3"/><path d="M12 11v6"/><circle cx="12" cy="7.6" r=".6" fill="currentColor"/>',
  cerrar:       '<path d="M6 6l12 12M18 6 6 18"/>',
  mas:          '<path d="M12 5v14M5 12h14"/>',
  llama:        '<path d="M12 21.2c-3.8 0-6.6-2.7-6.6-6.3 0-3.5 2.5-5.4 3.7-8.6.3 2 1.2 3.1 2.4 3.7.1-3 1.5-5.5 3.5-7.3-.2 3 3.7 5.5 3.7 11.5 0 4-2.9 7-6.7 7z"/><path d="M12 21.2c-1.6 0-2.8-1.1-2.8-2.7 0-1.7 1.3-2.6 2.1-4.1.8 1.4 3.5 2.4 3.5 4.2 0 1.5-1.2 2.6-2.8 2.6z"/>',
  sol:          '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>',
  luna:         '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.8 6.8 0 0 0 10.5 10.5z"/>',
  auto:         '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17a8.5 8.5 0 0 0 0-17z" fill="currentColor"/>',
  // tren superior: tronco y brazos sacando músculo
  fuerza_sup:   '<circle cx="12" cy="4.6" r="2.1"/><path d="M8 9h8l-1.8 11h-4.4z"/><path d="M8 9.3 4.6 12.6 4.4 7.6"/><path d="M16 9.3l3.4 3.3.2-5"/><path d="M10 13.5h4"/>',
  // tren inferior: cadera y las dos piernas
  fuerza_inf:   '<path d="M6.8 3.5h10.4"/><path d="M6.8 3.5 6.3 11l1.4 8.5H5"/><path d="M11.3 6.5 10.4 11l.6 8.5"/><path d="M17.2 3.5l.5 7.5-1.4 8.5H19"/><path d="M12.7 6.5l.9 4.5-.6 8.5"/><path d="M11.3 6.5h1.4"/>',
  // caminar: persona andando
  caminar:      '<circle cx="13.5" cy="4" r="1.9"/><path d="M13 7.6 11.2 13.5"/><path d="M11.2 13.5 8.6 20.5"/><path d="M11.2 13.5l3.1 2.9.9 4.1"/><path d="M12.6 9 9.3 11.2 8.6 13.8"/><path d="M12.6 9l2.4 2.9 2.6.6"/>',
  // grupeta: tres personas juntas
  grupeta:      '<circle cx="12" cy="8" r="3"/><path d="M6.8 19c.5-3.3 2.5-5.2 5.2-5.2s4.7 1.9 5.2 5.2"/><path d="M6.3 11.5a2.3 2.3 0 1 1 .9-4.4M2.5 17.5c.3-2 1.3-3.3 2.9-3.8M17.7 11.5a2.3 2.3 0 1 0-.9-4.4M21.5 17.5c-.3-2-1.3-3.3-2.9-3.8"/>',
  capas:        '<path d="M12 3.5 21 8l-9 4.5L3 8l9-4.5z"/><path d="m3 12 9 4.5 9-4.5"/><path d="m3 16 9 4.5 9-4.5"/>',
  reloj:        '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  compartir:    '<path d="M12 15V3.5M7.5 8 12 3.5 16.5 8"/><path d="M5 12.5v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>',
  ojo:          '<path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  ojo_no:       '<path d="M2.5 12s3.5-6.5 9.5-6.5c2 0 3.7.7 5.1 1.7M21.5 12s-3.5 6.5-9.5 6.5c-2 0-3.7-.7-5.1-1.7"/><path d="M9.9 14.1a3 3 0 0 1 4.2-4.2M4 20 20 4"/>',
  cuenta:       '<circle cx="12" cy="8" r="3.6"/><path d="M4.8 20c.9-3.6 3.7-5.6 7.2-5.6s6.3 2 7.2 5.6"/>',
  nube:         '<path d="M7 18.5a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.5 1.6A3.8 3.8 0 0 1 17.5 18.5z"/><path d="M9.5 14l2 2 3.5-4"/>',
  grafica:      '<path d="M4 4.5v15h16"/><rect x="7" y="11" width="2.6" height="5.5" rx=".8"/><rect x="11.7" y="7.5" width="2.6" height="9" rx=".8"/><rect x="16.4" y="9.5" width="2.6" height="7" rx=".8"/>'
};

function icono(nombre, clase = '') {
  return `<svg class="ico ${clase}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TRAZOS[nombre] || ''}</svg>`;
}

/* Rendimiento: gráfica que sube, plana o que baja. */
const TRAZOS_MEJORA = {
  mejorando:  '<path d="M3 17.5 8.5 12l3.5 3.5L20.5 7"/><path d="M15 7h5.5v5.5"/>',
  estable:    '<path d="M3 12.5c2.5-2.2 4.5-2.2 6 0s4 2.2 6 0 3.6-2 5.5 0"/><path d="M3 18h18" opacity=".35"/>',
  sin_mejora: '<path d="M3 7l5.5 5.5L12 9l8.5 8.5"/><path d="M15 17.5h5.5V12"/>'
};
function iconoMejora(valor) {
  return `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TRAZOS_MEJORA[valor] || ''}</svg>`;
}

/* Readiness: cuentarrevoluciones de 5 segmentos; se colorean tantos como el nivel (1–5). */
function iconoIndicador(nivel) {
  const cx = 28, cy = 30, r = 21;
  let segmentos = '';
  for (let k = 0; k < 5; k++) {
    const a0 = Math.PI * (1 - k / 5) - 0.07, a1 = Math.PI * (1 - (k + 1) / 5) + 0.07;
    const p = a => `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy - r * Math.sin(a)).toFixed(2)}`;
    const lleno = k < nivel;
    segmentos += `<path d="M${p(a0)}A${r} ${r} 0 0 1 ${p(a1)}" stroke="${lleno ? 'currentColor' : 'var(--hueco)'}" stroke-width="7" stroke-linecap="round"/>`;
  }
  const ang = Math.PI * (1 - (nivel - 0.5) / 5);
  const nx = (cx + 14 * Math.cos(ang)).toFixed(1), ny = (cy - 14 * Math.sin(ang)).toFixed(1);
  return `<svg class="ico indicador" viewBox="0 0 56 36" fill="none" aria-hidden="true">${segmentos}
    <path d="M${cx} ${cy}L${nx} ${ny}" stroke="var(--aguja)" stroke-width="3" stroke-linecap="round"/>
    <circle cx="${cx}" cy="${cy}" r="4" fill="var(--aguja)"/><circle cx="${cx}" cy="${cy}" r="1.6" fill="var(--blanco)"/>
  </svg>`;
}

/* Sensaciones: cara rellena del color del nivel, con rasgos blancos; la boca se curva según el valor (1–5). */
function iconoCara(v) {
  const curva = (15.4 + (v - 3) * 2.6).toFixed(1);
  const boca = v === 3 ? 'M8.2 15.4h7.6' : `M7.6 15.4Q12 ${curva} 16.4 15.4`;
  const cejas = v <= 2 ? '<path d="M6.9 7.9l2.6 1M17.1 7.9l-2.6 1" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>' : '';
  const ojos = v === 5
    ? '<path d="M7.6 10.6q1.4-1.8 2.8 0M13.6 10.6q1.4-1.8 2.8 0" stroke="#fff" stroke-width="1.7" stroke-linecap="round" fill="none"/>'
    : '<circle cx="9" cy="10.4" r="1.35" fill="#fff"/><circle cx="15" cy="10.4" r="1.35" fill="#fff"/>';
  return `<svg class="ico cara" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="11" fill="currentColor"/>
    <circle cx="12" cy="12" r="11" fill="url(#brilloCara)"/>
    ${cejas}${ojos}
    <path d="${boca}" stroke="#fff" stroke-width="1.9" stroke-linecap="round" fill="none"/>
  </svg>`;
}

/* Degradado compartido para dar volumen a las caras (se inserta una vez en la página). */
function insertarDefsIconos() {
  if (typeof document === 'undefined' || document.getElementById('defs-iconos')) return;
  document.body.insertAdjacentHTML('afterbegin', `<svg id="defs-iconos" width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    <radialGradient id="brilloCara" cx=".35" cy=".25" r=".9"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/></radialGradient>
  </defs></svg>`);
}

if (typeof module !== 'undefined') module.exports = { icono, iconoMejora, iconoIndicador, iconoCara, insertarDefsIconos };
