/*
 * NUBE: cuenta y sincronización con Supabase.
 *
 * La app sigue guardando todo en el dispositivo (funciona sin conexión). Si has
 * iniciado sesión, además sube tus cambios y baja los de tus otros dispositivos.
 * Cada día lleva la hora de su último cambio ("actualizado"): si el mismo día se
 * ha tocado en dos sitios, gana la versión más reciente. Los días borrados se
 * recuerdan como "borrado" para que no vuelvan a aparecer desde la nube.
 */

const NUBE_CLAVES = {
  registros: 'conplex.registros.v1',
  borrados: 'conplex.borrados.v1',            // { fecha: hora del borrado }
  competicion: 'conplex.competicion.v1',
  fase: 'conplex.fase.v1',
  programado: 'conplex.programado.v1',        // { fecha, tipos }: lo programado para hoy
  ajustesActualizado: 'conplex.ajustesActualizado.v1',
  ultimaSync: 'conplex.ultimaSync.v1',
  dueno: 'conplex.dueno.v1',                 // cuenta a la que pertenecen los datos de este dispositivo
  alias: 'conplex.alias.v1'                  // alias de la cuenta, para la cabecera
};
// hecho2, minutos2 y rpe2: 2ª sesión del día (v42, necesita las columnas de supabase/doble_sesion.sql)
// series y series2: dureza de cada serie, texto "7 8 9" (v46, necesita supabase/dureza_series.sql)
// programado y programado2: entreno(s) que tenías programados ese día (v49, necesita supabase/programado.sql)
const CAMPOS_REGISTRO = ['fecha', 'predisposicion', 'mejora', 'sensaciones', 'nota', 'hecho', 'minutos', 'rpe', 'hecho2', 'minutos2', 'rpe2', 'series', 'series2', 'fase', 'programado', 'programado2'];
const HORA_ANTIGUA = '2000-01-01T00:00:00.000Z'; // registros de antes de existir la nube

let clienteSupabase = null;

function nubeConfigurada() {
  return typeof NUBE_CONFIG !== 'undefined' && !!NUBE_CONFIG.url && !!NUBE_CONFIG.clave && typeof supabase !== 'undefined';
}

function clienteNube() {
  if (!nubeConfigurada()) return null;
  if (!clienteSupabase) clienteSupabase = supabase.createClient(NUBE_CONFIG.url, NUBE_CONFIG.clave);
  return clienteSupabase;
}

async function usuarioNube() {
  const c = clienteNube();
  if (!c) return null;
  const { data } = await c.auth.getSession();
  return data?.session?.user ?? null;
}

async function entrarNube(email, contrasena, captchaToken) {
  const { data, error } = await clienteNube().auth.signInWithPassword({ email, password: contrasena, options: { captchaToken } });
  if (error) throw new Error(traducirError(error));
  return data.user;
}

/* Crea una cuenta nueva. Devuelve true si falta confirmar el email. */
async function crearCuentaNube(email, contrasena, perfil = {}, captchaToken) {
  const destino = new URL('index.html', location.href).href;
  const { data, error } = await clienteNube().auth.signUp({ email, password: contrasena, options: { emailRedirectTo: destino, data: perfil, captchaToken } });
  if (error) throw new Error(traducirError(error));
  return !data.session;
}

/* ---------- Perfil (nombre, fecha de nacimiento, código postal, nacionalidad y alias) ----------
 * Se guarda con la cuenta (datos del usuario en Supabase). Solo lo ve la propia persona. */

const CAMPOS_PERFIL = ['nombre', 'alias', 'fecha_nacimiento', 'codigo_postal', 'nacionalidad'];
const PAISES = ['España', 'Andorra', 'Argentina', 'Bolivia', 'Brasil', 'Chile', 'Colombia', 'Costa Rica', 'Cuba', 'Ecuador',
  'El Salvador', 'Guatemala', 'Honduras', 'México', 'Nicaragua', 'Panamá', 'Paraguay', 'Perú', 'Puerto Rico',
  'República Dominicana', 'Uruguay', 'Venezuela', 'Alemania', 'Bélgica', 'Estados Unidos', 'Francia', 'Irlanda',
  'Italia', 'Marruecos', 'Países Bajos', 'Polonia', 'Portugal', 'Reino Unido', 'Rumanía', 'Suiza', 'Ucrania'];

function perfilDe(usuario) {
  const m = usuario?.user_metadata || {};
  return Object.fromEntries(CAMPOS_PERFIL.map(k => [k, typeof m[k] === 'string' ? m[k] : '']));
}
const perfilCompleto = p => CAMPOS_PERFIL.every(k => p[k]);

function edadEn(fechaNacimiento) {
  const [a, m, d] = fechaNacimiento.split('-').map(Number);
  const hoy = new Date();
  let edad = hoy.getFullYear() - a;
  if (hoy.getMonth() + 1 < m || (hoy.getMonth() + 1 === m && hoy.getDate() < d)) edad--;
  return edad;
}

/* Comprueba el perfil y lo devuelve limpio; lanza un error con el motivo si algo falla. */
function validarPerfil(p) {
  const limpio = Object.fromEntries(CAMPOS_PERFIL.map(k => [k, String(p[k] || '').trim().replace(/\s+/g, ' ')]));
  if (limpio.nombre.length < 2 || limpio.nombre.length > 60) throw new Error('Escribe tu nombre (entre 2 y 60 letras).');
  if (!/^[\p{L}\p{N} ._-]{2,20}$/u.test(limpio.alias)) throw new Error('El alias debe tener entre 2 y 20 caracteres: letras, números, espacios, punto, guion o guion bajo.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(limpio.fecha_nacimiento)) throw new Error('Indica tu fecha de nacimiento.');
  const edad = edadEn(limpio.fecha_nacimiento);
  if (edad < 14) throw new Error('Para crear una cuenta tienes que tener al menos 14 años.');
  if (edad > 110) throw new Error('Revisa la fecha de nacimiento.');
  if (!/^[A-Za-z0-9 -]{3,10}$/.test(limpio.codigo_postal)) throw new Error('Revisa el código postal (de 3 a 10 caracteres).');
  limpio.codigo_postal = limpio.codigo_postal.toUpperCase();
  if (limpio.nacionalidad.length < 2 || limpio.nacionalidad.length > 40) throw new Error('Indica tu nacionalidad.');
  return limpio;
}

/* Los campos del perfil para un formulario. prefijo distingue los id de cada formulario. */
function camposPerfilHtml(prefijo, p = {}) {
  const esc = t => String(t || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const max = new Date().toLocaleDateString('sv-SE');
  return `
    <label class="campo"><span>Nombre</span><input type="text" id="${prefijo}-nombre" autocomplete="name" maxlength="60" required value="${esc(p.nombre)}"></label>
    <label class="campo"><span>Alias <em>es el nombre que verás en la cabecera de la app</em></span><input type="text" id="${prefijo}-alias" autocomplete="nickname" maxlength="20" required value="${esc(p.alias)}"></label>
    <label class="campo"><span>Fecha de nacimiento</span><input type="date" id="${prefijo}-fecha_nacimiento" autocomplete="bday" max="${max}" required value="${esc(p.fecha_nacimiento)}"></label>
    <label class="campo"><span>Código postal</span><input type="text" id="${prefijo}-codigo_postal" autocomplete="postal-code" inputmode="text" maxlength="10" required value="${esc(p.codigo_postal)}"></label>
    <label class="campo"><span>Nacionalidad</span><input type="text" id="${prefijo}-nacionalidad" list="lista-paises" autocomplete="country-name" maxlength="40" required value="${esc(p.nacionalidad)}"></label>
    <datalist id="lista-paises">${PAISES.map(x => `<option value="${x}">`).join('')}</datalist>`;
}

function leerCamposPerfil(prefijo) {
  return validarPerfil(Object.fromEntries(CAMPOS_PERFIL.map(k => [k, document.getElementById(`${prefijo}-${k}`)?.value || ''])));
}

async function guardarPerfilNube(perfil) {
  const { data, error } = await clienteNube().auth.updateUser({ data: perfil });
  if (error) throw new Error(traducirError(error));
  recordarAlias(data.user);
  return data.user;
}

/* Guarda el alias en el dispositivo para pintar la cabecera también sin conexión. */
function recordarAlias(usuario) {
  const alias = perfilDe(usuario).alias;
  if (alias) localStorage.setItem(NUBE_CLAVES.alias, alias);
  else localStorage.removeItem(NUBE_CLAVES.alias);
}

/* ---------- Comprobación antirrobots (Cloudflare Turnstile) ----------
 * Se activa al poner la clave pública (siteKey) en config.js y la secreta en Supabase
 * (Authentication → Attack Protection). Sin clave, los formularios funcionan igual que antes.
 * Casi siempre es invisible: solo pide un clic si la conexión parece sospechosa. */

const captchaActivo = () => typeof NUBE_CONFIG !== 'undefined' && !!NUBE_CONFIG.captcha?.siteKey;
let promesaTurnstile = null;
function cargarTurnstile() {
  if (!promesaTurnstile) {
    promesaTurnstile = new Promise((ok, mal) => {
      const s = document.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.async = true;
      s.onload = () => ok(window.turnstile);
      s.onerror = () => { promesaTurnstile = null; mal(new Error('No se pudo cargar la comprobación antirrobots. Revisa la conexión e inténtalo otra vez.')); };
      document.head.appendChild(s);
    });
  }
  return promesaTurnstile;
}

/* Pone la comprobación en un formulario (antes de su botón). token() espera a que esté lista. */
function ponerCaptcha(form) {
  if (!captchaActivo() || !form) return { token: async () => undefined, reiniciar() {} };
  const caja = document.createElement('div');
  caja.className = 'captcha';
  form.insertBefore(caja, form.querySelector('[type="submit"]'));
  let token = null, id = null;
  const esperando = [];
  const listo = cargarTurnstile().then(t => {
    id = t.render(caja, {
      sitekey: NUBE_CONFIG.captcha.siteKey, language: 'es', appearance: 'interaction-only',
      theme: document.documentElement.dataset.tema === 'oscuro' ? 'dark' : document.documentElement.dataset.tema === 'claro' ? 'light' : 'auto',
      callback: v => { token = v; esperando.splice(0).forEach(f => f(v)); },
      'expired-callback': () => { token = null; },
      'error-callback': () => { token = null; }
    });
  });
  listo.catch(() => {});
  return {
    async token() {
      await listo;
      if (token) return token;
      return new Promise((ok, mal) => {
        esperando.push(ok);
        setTimeout(() => mal(new Error('La comprobación antirrobots aún no ha terminado. Espera un momento y vuelve a pulsar.')), 15000);
      });
    },
    reiniciar() { token = null; if (id !== null) window.turnstile?.reset(id); }
  };
}

/* Guarda una sugerencia en la nube (solo con sesión iniciada). */
async function enviarSugerenciaNube(texto) {
  const { error } = await clienteNube().from('sugerencias').insert({ texto });
  if (error) throw new Error(traducirError(error));
}

/* Manda un correo con un enlace para poner una contraseña nueva. */
async function pedirNuevaContrasena(email, captchaToken) {
  const destino = new URL('index.html', location.href).href;
  const { error } = await clienteNube().auth.resetPasswordForEmail(email, { redirectTo: destino, captchaToken });
  if (error) throw new Error(traducirError(error));
}

async function cambiarContrasena(nueva) {
  const { error } = await clienteNube().auth.updateUser({ password: nueva });
  if (error) throw new Error(traducirError(error));
}

/* Borra la cuenta y todos sus datos de la nube (función borrar_mi_cuenta en Supabase). */
async function borrarCuentaNube() {
  const c = clienteNube();
  const { error } = await c.rpc('borrar_mi_cuenta');
  if (error) throw new Error(traducirError(error));
  await c.auth.signOut({ scope: 'local' });
  localStorage.removeItem(NUBE_CLAVES.ultimaSync);
  localStorage.removeItem(NUBE_CLAVES.alias);
}

/* Borra del dispositivo los días, las series de la calculadora y los ajustes de la cuenta (no toca la nube ni el tema). */
function borrarDatosLocales() {
  ['registros', 'borrados', 'competicion', 'fase', 'programado', 'ajustesActualizado', 'ultimaSync', 'dueno']
    .forEach(k => localStorage.removeItem(NUBE_CLAVES[k]));
  localStorage.removeItem(SERIES_CLAVE);
}

/* Cierra sesión. Antes sube lo pendiente (máx. 5 s); con borrarLocal quita también los datos del dispositivo. */
async function salirNube({ borrarLocal = false } = {}) {
  const c = clienteNube();
  if (c) {
    clearTimeout(temporizadorNube);
    try { await Promise.race([sincronizarNube(), new Promise(r => setTimeout(r, 5000))]); } catch { /* sin conexión */ }
    await c.auth.signOut();
  }
  localStorage.removeItem(NUBE_CLAVES.ultimaSync);
  localStorage.removeItem(NUBE_CLAVES.alias);
  if (borrarLocal) borrarDatosLocales();
}

/* Pregunta y cierra sesión. Devuelve false si se cancela. */
async function cerrarSesionPreguntando() {
  if (!confirm('¿Cerrar sesión en este dispositivo?')) return false;
  const borrar = confirm('¿Borrar también tus días y las series de la calculadora de este dispositivo?\n\n' +
    'Siguen guardados en tu cuenta. Bórralos si este móvil u ordenador lo usa otra persona.\n\n' +
    'Aceptar: borrarlos de aquí · Cancelar: dejarlos');
  await salirNube({ borrarLocal: borrar });
  return true;
}

function traducirError(error) {
  const m = (error?.message || '').toLowerCase();
  if (m.includes('captcha')) return 'Falló la comprobación antirrobots. Vuelve a intentarlo.';
  if (m.includes('invalid login')) return 'Email o contraseña incorrectos.';
  if (m.includes('email not confirmed')) return 'Falta confirmar el email (revisa tu correo).';
  if (m.includes('failed to fetch') || m.includes('network')) return 'Sin conexión con la nube. Prueba más tarde.';
  if (m.includes('rate limit')) return 'Demasiados intentos. Espera un rato y vuelve a probar.';
  if (m.includes('signups not allowed') || m.includes('signup is disabled')) return 'Ahora mismo no se pueden crear cuentas nuevas.';
  if (m.includes('already registered') || m.includes('already been registered')) return 'Ya existe una cuenta con ese email. Prueba a entrar.';
  if (m.includes('password should') || m.includes('weak password')) return 'La contraseña es demasiado débil: usa al menos 8 caracteres.';
  if (m.includes('invalid') && m.includes('email')) return 'Ese email no parece válido.';
  if (m.includes('same password') || m.includes('different from the old')) return 'La contraseña nueva tiene que ser distinta de la anterior.';
  if (m.includes('expired') || m.includes('invalid') && m.includes('link')) return 'El enlace ha caducado. Pide uno nuevo.';
  if (m.includes('not authorized')) return 'No se ha podido enviar el correo de confirmación a ese email.';
  console.warn('Error de la nube:', error);
  return 'Algo ha fallado al conectar con la nube. Tus datos siguen guardados en este dispositivo; prueba otra vez en un rato.';
}

/* Baja TODOS los registros de la cuenta (de 1000 en 1000, el máximo por petición). */
async function leerRegistrosNube({ incluirBorrados = false } = {}) {
  const c = clienteNube();
  const todos = [];
  for (let desde = 0; ; desde += 1000) {
    let consulta = c.from('registros').select('*').order('fecha').range(desde, desde + 999);
    if (!incluirBorrados) consulta = consulta.eq('borrado', false);
    const { data, error } = await consulta;
    if (error) throw new Error(traducirError(error));
    todos.push(...data);
    if (data.length < 1000) break;
  }
  return todos;
}

async function leerAjustesNube() {
  const { data, error } = await clienteNube().from('ajustes').select('*').maybeSingle();
  if (error) throw new Error(traducirError(error));
  return data;
}

/* ---------- Lógica de fusión (pura, sin red: se puede probar aparte) ---------- */

const horaDe = x => Date.parse(x?.actualizado || HORA_ANTIGUA) || 0;

function limpiarRegistro(r) {
  const limpio = {};
  CAMPOS_REGISTRO.forEach(k => { limpio[k] = r[k] ?? null; });
  if (limpio.nota === null) limpio.nota = '';
  limpio.actualizado = r.actualizado || HORA_ANTIGUA;
  return limpio;
}

/*
 * locales: registros del dispositivo · borrados: { fecha: hora } · remotos: filas de la nube.
 * Devuelve la lista final para el dispositivo y las filas que hay que subir.
 */
function fusionarRegistros(locales, borrados, remotos) {
  const porFecha = new Map();
  locales.forEach(r => porFecha.set(r.fecha, { local: r }));
  Object.entries(borrados || {}).forEach(([fecha, hora]) => {
    const e = porFecha.get(fecha) || {};
    if (!e.local || horaDe(e.local) < Date.parse(hora)) e.localBorrado = hora;
    porFecha.set(fecha, e);
  });
  remotos.forEach(r => {
    const e = porFecha.get(r.fecha) || {};
    e.remoto = r;
    porFecha.set(r.fecha, e);
  });

  const final = [];
  const subir = [];
  porFecha.forEach((e, fecha) => {
    // versión local: el registro o su borrado, la que sea más nueva
    const local = e.localBorrado ? { fecha, borrado: true, actualizado: e.localBorrado } : e.local ? { ...e.local, borrado: false } : null;
    const remoto = e.remoto || null;
    let ganador;
    if (local && (!remoto || horaDe(local) > horaDe(remoto))) {
      ganador = local;
      if (!(local.borrado && !remoto)) subir.push(local); // borrar algo que la nube no tiene: nada que subir
    } else {
      ganador = remoto;
    }
    if (ganador && !ganador.borrado) final.push(limpiarRegistro(ganador));
  });
  final.sort((a, b) => b.fecha.localeCompare(a.fecha));
  return { final, subir };
}

function filaParaSubir(r, userId) {
  if (r.borrado) {
    // una fila borrada aún necesita los campos obligatorios
    return { user_id: userId, fecha: r.fecha, predisposicion: 'normal', mejora: 'estable', borrado: true, actualizado: r.actualizado };
  }
  const fila = { user_id: userId, borrado: false };
  CAMPOS_REGISTRO.forEach(k => { fila[k] = r[k] ?? null; });
  // los mismos límites que la base de datos: un dato fuera de rango no puede atascar la subida de todos los días
  if (typeof fila.nota === 'string') fila.nota = fila.nota.slice(0, 1000);
  const entero = (v, min, max) => Number.isInteger(v) && v >= min && v <= max ? v : null;
  fila.sensaciones = entero(fila.sensaciones, 1, 5);
  fila.minutos = entero(fila.minutos, 1, 900);
  fila.rpe = entero(fila.rpe, 1, 10);
  fila.minutos2 = entero(fila.minutos2, 1, 900);
  fila.rpe2 = entero(fila.rpe2, 1, 10);
  fila.series = seriesValidas(fila.series, fila.hecho);
  fila.series2 = seriesValidas(fila.series2, fila.hecho2);
  if (!fila.hecho2) { fila.hecho2 = null; fila.minutos2 = null; fila.rpe2 = null; }
  fila.actualizado = r.actualizado || HORA_ANTIGUA;
  return fila;
}

/* Series de la curva de potencia: baja las de la cuenta, las fusiona y sube lo más nuevo de este dispositivo. */
async function sincronizarSeries(c, userId) {
  const antes = localStorage.getItem(SERIES_CLAVE);
  const { data, error } = await c.from('series_curva').select('t,tipo,w,rpe,borrado,actualizado').order('t').limit(1000);
  if (error) throw new Error(traducirError(error));
  const { final, subir } = fusionarSeries(leerSeriesLocales(), data);
  if (subir.length) {
    const filas = subir.map(q => ({ user_id: userId, t: q.t, tipo: q.tipo ?? null, w: q.w ?? null, rpe: q.rpe ?? null, borrado: q.borrado, actualizado: q.actualizado }));
    const { error: e2 } = await c.from('series_curva').upsert(filas, { onConflict: 'user_id,t' });
    if (e2) throw new Error(traducirError(e2));
  }
  // si se ha tocado algo mientras tanto no se pisa: otra vuelta en un momento
  if (localStorage.getItem(SERIES_CLAVE) !== antes) avisarCambioNube();
  else guardarSeriesLocales({ series: final, borradas: {} });
}

/* ---------- Sincronización completa ---------- */

let sincronizando = null;

async function sincronizarNube() {
  if (sincronizando) return sincronizando;
  sincronizando = (async () => {
    const usuario = await usuarioNube();
    if (!usuario) return { estado: 'sin-sesion' };
    const c = clienteNube();
    migrarSeriesAntiguas();

    // 0. Si los datos de este dispositivo son de OTRA cuenta (ya están en su nube), no se mezclan:
    //    se quitan de aquí y se cargan los de la cuenta que acaba de entrar.
    const dueno = localStorage.getItem(NUBE_CLAVES.dueno);
    const otraCuenta = !!dueno && dueno !== usuario.id;
    if (otraCuenta) borrarDatosLocales();

    // 1. Registros
    const textoLocal = localStorage.getItem(NUBE_CLAVES.registros) || '[]';
    const textoBorrados = localStorage.getItem(NUBE_CLAVES.borrados) || '{}';
    const locales = JSON.parse(textoLocal);
    const borrados = JSON.parse(textoBorrados);
    const remotos = await leerRegistrosNube({ incluirBorrados: true });
    const { final, subir } = fusionarRegistros(locales, borrados, remotos);
    for (let i = 0; i < subir.length; i += 500) {
      const lote = subir.slice(i, i + 500).map(r => filaParaSubir(r, usuario.id));
      const { error } = await c.from('registros').upsert(lote, { onConflict: 'user_id,fecha' });
      if (error) throw new Error(traducirError(error));
    }
    const despues = JSON.stringify(final);
    const tocadoMientras = (localStorage.getItem(NUBE_CLAVES.registros) || '[]') !== textoLocal ||
      (localStorage.getItem(NUBE_CLAVES.borrados) || '{}') !== textoBorrados;
    if (tocadoMientras) {
      // has cambiado algo mientras sincronizaba: no lo piso, otra vuelta en un momento
      avisarCambioNube();
    } else {
      localStorage.setItem(NUBE_CLAVES.registros, despues);
      localStorage.removeItem(NUBE_CLAVES.borrados);
    }

    // 2. Ajustes (competición y fase): gana el cambio más reciente
    const remotoAj = await leerAjustesNube();
    const horaLocalAj = localStorage.getItem(NUBE_CLAVES.ajustesActualizado);
    let ajustesCambiados = false;
    if (remotoAj && (!horaLocalAj || Date.parse(remotoAj.actualizado) > Date.parse(horaLocalAj))) {
      const comp = remotoAj.competicion, fase = remotoAj.fase;
      if (comp) localStorage.setItem(NUBE_CLAVES.competicion, comp); else localStorage.removeItem(NUBE_CLAVES.competicion);
      if (fase) localStorage.setItem(NUBE_CLAVES.fase, fase); else localStorage.removeItem(NUBE_CLAVES.fase);
      localStorage.setItem(NUBE_CLAVES.ajustesActualizado, remotoAj.actualizado);
      ajustesCambiados = true;
    } else if (horaLocalAj && (!remotoAj || Date.parse(horaLocalAj) > Date.parse(remotoAj.actualizado))) {
      const { error } = await c.from('ajustes').upsert({
        user_id: usuario.id,
        competicion: localStorage.getItem(NUBE_CLAVES.competicion) || null,
        fase: localStorage.getItem(NUBE_CLAVES.fase) || null,
        actualizado: horaLocalAj
      });
      if (error) throw new Error(traducirError(error));
    }

    localStorage.setItem(NUBE_CLAVES.ultimaSync, new Date().toISOString());
    localStorage.setItem(NUBE_CLAVES.dueno, usuario.id);

    // 3. Series de la calculadora. Va al final y aparte: si falla, los días ya están a salvo.
    let errorSeries = null;
    try { await sincronizarSeries(c, usuario.id); } catch (e) { errorSeries = e; }
    return { estado: 'ok', errorSeries, subidos: subir.length, cambiosLocales: otraCuenta || (!tocadoMientras && textoLocal !== despues) || ajustesCambiados };
  })();
  try {
    return await sincronizando;
  } finally {
    sincronizando = null;
  }
}

/* La app avisa de cada cambio; se sube unos segundos después (agrupa varios cambios seguidos). */
let temporizadorNube = null;
let alTerminarSincronizacion = null; // la app pone aquí qué hacer al acabar

function avisarCambioNube() {
  if (!nubeConfigurada()) return;
  clearTimeout(temporizadorNube);
  temporizadorNube = setTimeout(() => sincronizarYAvisar(), 2000);
}

async function sincronizarYAvisar() {
  try {
    const r = await sincronizarNube();
    alTerminarSincronizacion?.(r, null);
    return r;
  } catch (e) {
    alTerminarSincronizacion?.(null, e);
    return null;
  }
}

/* Botón con un ojo para ver u ocultar la contraseña mientras se escribe. */
function ponerOjoContrasena(input) {
  if (!input || input.parentElement.classList.contains('con-ojo')) return;
  const caja = document.createElement('span');
  caja.className = 'con-ojo';
  input.replaceWith(caja);
  caja.appendChild(input);
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'boton-ojo';
  const pintar = () => {
    const visible = input.type === 'text';
    boton.innerHTML = icono(visible ? 'ojo_no' : 'ojo');
    boton.setAttribute('aria-label', visible ? 'Ocultar contraseña' : 'Mostrar contraseña');
    boton.title = boton.getAttribute('aria-label');
  };
  boton.addEventListener('click', () => { input.type = input.type === 'password' ? 'text' : 'password'; pintar(); input.focus(); });
  pintar();
  caja.appendChild(boton);
}

if (typeof module !== 'undefined') module.exports = { fusionarRegistros, filaParaSubir, limpiarRegistro };
