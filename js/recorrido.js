/* ComplexTraining · recorrido guiado: la primera vez (al cerrar la bienvenida) señala las partes
 * principales de la app, una a una. Se puede repetir desde la bienvenida (botón ⓘ de arriba). */

const CLAVE_RECORRIDO = 'conplex.recorrido.v1';

const PASOS_RECORRIDO = [
  { sel: '#fase', titulo: 'La fase de tu temporada', texto: 'Empieza eligiendo en qué momento de la temporada estás. La app adapta el entreno principal a tu fase. Si no lo sabes, elige Base.' },
  { sel: '#programado', titulo: 'Lo que tienes programado', texto: 'Si sigues un plan, marca lo que toca hoy. Cuando apuntes cómo te has levantado, la app te dirá si es adecuado o si conviene cambiarlo.' },
  { sel: '#opciones-predisposicion', titulo: 'Cómo te levantas', texto: 'Cada día, antes de entrenar, marca cómo de preparado te sientes. Mejor siempre a la misma hora.' },
  { sel: '#opciones-mejora', titulo: 'Cómo va tu rendimiento', texto: 'Compara un entreno o un test que repitas a menudo: ¿vas mejor, igual o peor que de costumbre?' },
  { sel: '#guardar', titulo: 'Guarda el día', texto: 'Con eso la app calcula tu estado y te dice qué entreno te conviene hoy. Después de entrenar puedes añadir lo que hiciste.' },
  { sel: '[data-vista="entrenos"]', titulo: 'Entrenos', texto: 'Cada tipo de entreno explicado: en qué consiste, para qué sirve y cuándo te lo recomienda la app.' },
  { sel: '[data-vista="historico"]', titulo: 'Histórico', texto: 'Tu semana, el calendario, las gráficas, tu cuenta en la nube, las copias de seguridad y un buzón para enviarnos sugerencias.' },
  { sel: '#abrir-bienvenida', titulo: '¿Dudas?', texto: 'Aquí vuelves a ver la presentación y este recorrido. Y en cada sección, el botón ? te explica cada dato.' }
];

let recorrido = null;

function visible(el) {
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}

function iniciarRecorrido() {
  if (recorrido) return;
  if (typeof cambiarVista === 'function') cambiarVista('hoy');
  const foco = document.createElement('div');
  foco.className = 'recorrido-foco';
  const globo = document.createElement('div');
  globo.className = 'recorrido-globo';
  globo.setAttribute('role', 'dialog');
  globo.setAttribute('aria-modal', 'true');
  globo.setAttribute('aria-labelledby', 'recorrido-titulo');
  const tapa = document.createElement('div');
  tapa.className = 'recorrido-tapa'; // evita tocar la app mientras dura el recorrido
  document.body.append(tapa, foco, globo);
  recorrido = { foco, globo, tapa, paso: -1, pasos: PASOS_RECORRIDO.filter(p => visible(document.querySelector(p.sel))) };
  addEventListener('resize', colocarRecorrido);
  addEventListener('keydown', teclaRecorrido, true);
  irAPaso(0);
}

function teclaRecorrido(e) {
  if (!recorrido) return;
  if (e.key === 'Escape') { e.preventDefault(); terminarRecorrido(); }
  if (e.key === 'ArrowRight') { e.preventDefault(); irAPaso(recorrido.paso + 1); }
  if (e.key === 'ArrowLeft') { e.preventDefault(); irAPaso(recorrido.paso - 1); }
}

function irAPaso(n) {
  const r = recorrido;
  if (n < 0) return;
  if (n >= r.pasos.length) { terminarRecorrido(); return; }
  r.paso = n;
  const p = r.pasos[n];
  const ultimo = n === r.pasos.length - 1;
  r.globo.innerHTML = `
    <span class="recorrido-cuenta">${n + 1} de ${r.pasos.length}</span>
    <h3 id="recorrido-titulo">${p.titulo}</h3>
    <p>${p.texto}</p>
    <div class="recorrido-botones">
      <button type="button" class="enlace" data-r="saltar">${ultimo ? '' : 'Saltar'}</button>
      ${n > 0 ? '<button type="button" class="boton-secundario" data-r="atras">Atrás</button>' : ''}
      <button type="button" class="boton-principal" data-r="siguiente">${ultimo ? 'Empezar a usarla' : 'Siguiente'}</button>
    </div>`;
  const saltar = r.globo.querySelector('[data-r="saltar"]');
  if (ultimo) saltar.remove(); else saltar.addEventListener('click', terminarRecorrido);
  r.globo.querySelector('[data-r="atras"]')?.addEventListener('click', () => irAPaso(n - 1));
  r.globo.querySelector('[data-r="siguiente"]').addEventListener('click', () => irAPaso(n + 1));
  const el = document.querySelector(p.sel);
  const caja = el.getBoundingClientRect();
  if (caja.top < 80 || caja.bottom > innerHeight - 220) el.scrollIntoView({ block: 'center', behavior: 'instant' });
  colocarRecorrido();
  r.globo.querySelector('[data-r="siguiente"]').focus({ preventScroll: true });
}

function colocarRecorrido() {
  const r = recorrido;
  if (!r) return;
  const el = document.querySelector(r.pasos[r.paso].sel);
  const c = el.getBoundingClientRect();
  const m = 6;
  Object.assign(r.foco.style, { left: `${c.left - m}px`, top: `${c.top - m}px`, width: `${c.width + 2 * m}px`, height: `${c.height + 2 * m}px` });
  const g = r.globo;
  const ancho = Math.min(340, innerWidth - 24);
  g.style.width = `${ancho}px`;
  const alto = g.offsetHeight;
  let top = c.bottom + 14;
  if (top + alto > innerHeight - 12) top = c.top - alto - 14;   // si no cabe debajo, encima
  if (top < 12) top = Math.max(12, innerHeight - alto - 12);
  let left = c.left + c.width / 2 - ancho / 2;
  left = Math.max(12, Math.min(left, innerWidth - ancho - 12));
  Object.assign(g.style, { left: `${left}px`, top: `${top}px` });
}

function terminarRecorrido() {
  const r = recorrido;
  if (!r) return;
  r.foco.remove(); r.globo.remove(); r.tapa.remove();
  removeEventListener('resize', colocarRecorrido);
  removeEventListener('keydown', teclaRecorrido, true);
  recorrido = null;
  localStorage.setItem(CLAVE_RECORRIDO, '1');
  scrollTo({ top: 0, behavior: 'instant' });
}

// La primera vez, al cerrar la bienvenida. Y siempre que se pida desde la bienvenida.
document.querySelector('#bienvenida')?.addEventListener('close', () => {
  if (!localStorage.getItem(CLAVE_RECORRIDO)) setTimeout(iniciarRecorrido, 250);
});
document.querySelector('#ver-recorrido')?.addEventListener('click', () => {
  document.querySelector('#bienvenida').close();
  localStorage.removeItem(CLAVE_RECORRIDO);
});
