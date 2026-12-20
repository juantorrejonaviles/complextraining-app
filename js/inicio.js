/* Portada: cuenta (entrar o crear), instalar la app y enlaces a la app y al análisis. */

const $ = sel => document.querySelector(sel);
const CLAVE_TEMA = 'conplex.tema.v1';
const TEMAS = ['auto', 'claro', 'oscuro'];

const escapar = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function ponerIconos(raiz = document) {
  raiz.querySelectorAll('[data-icono]').forEach(el => {
    if (!el.firstElementChild) el.insertAdjacentHTML('afterbegin', icono(el.dataset.icono));
  });
}

function aplicarTema() {
  let tema = localStorage.getItem(CLAVE_TEMA);
  if (!TEMAS.includes(tema)) tema = 'auto';
  if (tema === 'auto') delete document.documentElement.dataset.tema;
  else document.documentElement.dataset.tema = tema;
  $('#cambiar-tema').innerHTML = icono({ auto: 'auto', claro: 'sol', oscuro: 'luna' }[tema]);
  $('#cambiar-tema').setAttribute('aria-label', 'Tema ' + { auto: 'automático', claro: 'claro', oscuro: 'oscuro' }[tema] + '. Pulsa para cambiar');
}

/* ---------- Cuenta ---------- */

let modoCuenta = 'entrar'; // 'entrar' | 'crear' | 'olvido' | 'nueva'
// lo que trae el enlace de un correo (confirmar cuenta o cambiar contraseña), antes de que se limpie la dirección
const enlaceCorreo = new URLSearchParams(location.hash.slice(1));
let mensajeInicial = '';
if (enlaceCorreo.get('type') === 'signup') mensajeInicial = 'Tu email está confirmado. ¡Bienvenido!';
if (enlaceCorreo.get('type') === 'recovery') modoCuenta = 'nueva';
if (enlaceCorreo.get('error_description')) mensajeInicial = 'El enlace del correo no es válido o ha caducado. Pide uno nuevo.';
const registroAbierto = () => typeof NUBE_CONFIG !== 'undefined' && NUBE_CONFIG.registroAbierto === true;
// enlaces desde la app: index.html#crear (crear cuenta) e index.html#olvido (contraseña olvidada)
if (location.hash === '#crear' && registroAbierto()) modoCuenta = 'crear';
if (location.hash === '#olvido') modoCuenta = 'olvido';

async function pintarCuenta(mensaje = '') {
  const caja = $('#cuenta-contenido');
  if (!nubeConfigurada()) {
    caja.innerHTML = '<p class="pequeno">Las cuentas no están disponibles ahora mismo. Puedes usar la app igualmente: tus datos se guardan en tu dispositivo.</p>';
    return;
  }
  let usuario = null;
  if (!caja.innerHTML.trim()) caja.innerHTML = '<p class="pequeno">Cargando…</p>';
  try {
    // si la nube tarda (sin conexión o bloqueada), seguimos sin sesión a los 4 segundos
    usuario = await Promise.race([usuarioNube(), new Promise(r => setTimeout(() => r(null), 4000))]);
  } catch { /* sin conexión */ }

  if (usuario && modoCuenta === 'nueva') {
    caja.innerHTML = `
      <p class="pequeno">Escribe tu contraseña nueva para ${escapar(usuario.email)}.</p>
      <form id="form-nueva" class="nube-form">
        <label class="campo"><span>Contraseña nueva <em>mínimo 8 caracteres</em></span><input type="password" id="nueva-pass" autocomplete="new-password" minlength="8" required></label>
        <label class="campo"><span>Repite la contraseña</span><input type="password" id="nueva-pass2" autocomplete="new-password" minlength="8" required></label>
        <button type="submit" class="boton-principal" id="nueva-enviar">Guardar contraseña</button>
        <p class="nube-error" id="nueva-error" hidden></p>
      </form>`;
    caja.querySelectorAll('input[type="password"]').forEach(ponerOjoContrasena);
    $('#form-nueva').addEventListener('submit', async e => {
      e.preventDefault();
      const error = $('#nueva-error');
      error.hidden = true;
      if ($('#nueva-pass').value !== $('#nueva-pass2').value) { error.textContent = 'Las dos contraseñas no coinciden.'; error.hidden = false; return; }
      $('#nueva-enviar').disabled = true;
      try {
        await cambiarContrasena($('#nueva-pass').value);
        modoCuenta = 'entrar';
        pintarCuenta('Contraseña cambiada. Ya puedes usarla en todos tus dispositivos.');
      } catch (err) {
        error.textContent = err.message; error.hidden = false;
        $('#nueva-enviar').disabled = false;
      }
    });
    return;
  }

  if (usuario) {
    caja.innerHTML = `
      <p class="nube-estado ok"><span class="punto"></span>${perfilDe(usuario).alias ? `Hola, ${escapar(perfilDe(usuario).alias)}` : `Has entrado como ${escapar(usuario.email)}`}</p>
      ${perfilCompleto(perfilDe(usuario)) ? '' : '<p class="pequeno">Te faltan datos del perfil: complétalos en la app, en Histórico → Cuenta en la nube → Mi perfil.</p>'}
      ${mensaje ? `<p class="aviso-ok">${escapar(mensaje)}</p>` : ''}
      <div class="botones-fila">
        <a class="boton-secundario boton-enlace" href="app.html"><span data-icono="hoy"></span>Abrir la app</a>
        <a class="boton-secundario boton-enlace" href="analisis.html"><span data-icono="grafica"></span>Ver mi análisis</a>
      </div>
      <p class="nube-salir"><button type="button" class="enlace" id="cuenta-salir">Cerrar sesión</button></p>`;
    ponerIconos(caja);
    $('#cuenta-salir').addEventListener('click', async () => {
      if (await cerrarSesionPreguntando()) pintarCuenta();
    });
    return;
  }

  if (modoCuenta === 'olvido') {
    caja.innerHTML = `
      <p class="pequeno">Escribe el email de tu cuenta y te mandaremos un enlace para poner una contraseña nueva.</p>
      ${mensaje ? `<p class="aviso-ok">${escapar(mensaje)}</p>` : ''}
      <form id="form-olvido" class="nube-form">
        <label class="campo"><span>Email</span><input type="email" id="olvido-email" autocomplete="username" required></label>
        <button type="submit" class="boton-principal" id="olvido-enviar">Enviar enlace</button>
        <p class="nube-error" id="olvido-error" hidden></p>
      </form>
      <p class="pequeno nota-cuenta"><button type="button" class="enlace" id="olvido-volver">Volver a entrar</button></p>`;
    $('#olvido-volver').addEventListener('click', () => { modoCuenta = 'entrar'; pintarCuenta(); });
    const captchaOlvido = ponerCaptcha($('#form-olvido'));
    $('#form-olvido').addEventListener('submit', async e => {
      e.preventDefault();
      $('#olvido-enviar').disabled = true;
      try {
        const token = await captchaOlvido.token();
        captchaOlvido.reiniciar();
        await pedirNuevaContrasena($('#olvido-email').value.trim(), token);
        modoCuenta = 'entrar';
        pintarCuenta('Si ese email tiene cuenta, te llegará un correo en unos minutos (mira también en spam).');
      } catch (err) {
        const p = $('#olvido-error'); p.textContent = err.message; p.hidden = false;
        $('#olvido-enviar').disabled = false;
      }
    });
    return;
  }

  const crear = modoCuenta === 'crear';
  caja.innerHTML = `
    ${registroAbierto() ? `
      <div class="selector-cuenta" role="tablist">
        <button type="button" role="tab" data-modo="entrar" aria-selected="${!crear}">Entrar</button>
        <button type="button" role="tab" data-modo="crear" aria-selected="${crear}">Crear cuenta</button>
      </div>` : ''}
    <p class="pequeno">${crear
      ? 'Crea tu cuenta gratis para guardar tus días en la nube y verlos en todos tus dispositivos.'
      : 'Entra para tener tus días en todos tus dispositivos.'}</p>
    ${mensaje ? `<p class="aviso-ok">${escapar(mensaje)}</p>` : ''}
    <form id="form-cuenta" class="nube-form">
      ${crear ? camposPerfilHtml('alta') : ''}
      <label class="campo"><span>${crear ? 'Correo electrónico' : 'Email'}</span><input type="email" id="cuenta-email" autocomplete="username" required></label>
      <label class="campo"><span>Contraseña${crear ? ' <em>mínimo 8 caracteres</em>' : ''}</span><input type="password" id="cuenta-pass" autocomplete="${crear ? 'new-password' : 'current-password'}" minlength="${crear ? 8 : 1}" required></label>
      ${crear ? `
        <label class="campo"><span>Repite la contraseña</span><input type="password" id="cuenta-pass2" autocomplete="new-password" minlength="8" required></label>
        <label class="casilla"><input type="checkbox" id="cuenta-acepto" required> <span>He leído la <a href="privacidad.html" target="_blank">política de privacidad</a> y entiendo que la app solo recomienda: no es consejo médico.</span></label>` : ''}
      <button type="submit" class="boton-principal" id="cuenta-enviar">${crear ? 'Crear cuenta' : 'Entrar'}</button>
      <p class="nube-error" id="cuenta-error" hidden></p>
    </form>
    ${crear ? '' : '<p class="pequeno nota-cuenta"><button type="button" class="enlace" id="cuenta-olvido">¿Has olvidado tu contraseña?</button></p>'}
    ${registroAbierto() ? '' : '<p class="pequeno nota-cuenta">Por ahora las cuentas nuevas se dan por invitación.</p>'}`;
  $('#cuenta-olvido')?.addEventListener('click', () => { modoCuenta = 'olvido'; pintarCuenta(); });

  caja.querySelectorAll('[data-modo]').forEach(b => b.addEventListener('click', () => {
    modoCuenta = b.dataset.modo;
    pintarCuenta();
  }));
  caja.querySelectorAll('input[type="password"]').forEach(ponerOjoContrasena);

  const captcha = ponerCaptcha($('#form-cuenta'));
  $('#form-cuenta').addEventListener('submit', async e => {
    e.preventDefault();
    const error = $('#cuenta-error');
    const boton = $('#cuenta-enviar');
    const email = $('#cuenta-email').value.trim();
    const pass = $('#cuenta-pass').value;
    error.hidden = true;
    let perfil = null;
    if (crear) {
      try { perfil = leerCamposPerfil('alta'); } catch (err) { error.textContent = err.message; error.hidden = false; return; }
    }
    if (crear && pass !== $('#cuenta-pass2').value) {
      error.textContent = 'Las dos contraseñas no coinciden.';
      error.hidden = false;
      return;
    }
    boton.disabled = true;
    boton.textContent = crear ? 'Creando…' : 'Entrando…';
    try {
      if (crear) {
        const token = await captcha.token();
        captcha.reiniciar();
        const pendiente = await crearCuentaNube(email, pass, perfil, token);
        modoCuenta = 'entrar';
        pintarCuenta(pendiente
          ? 'Te hemos enviado un correo. Abre el enlace para confirmar tu cuenta y después entra aquí.'
          : 'Cuenta creada. Ya puedes usar la app con tu cuenta.');
      } else {
        const token = await captcha.token();
        captcha.reiniciar();
        await entrarNube(email, pass, token);
        pintarCuenta();
      }
    } catch (err) {
      error.textContent = err.message;
      error.hidden = false;
      boton.disabled = false;
      boton.textContent = crear ? 'Crear cuenta' : 'Entrar';
    }
  });
}

/* ---------- Instalar ---------- */

let avisoInstalar = null;

function sistema() {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'ordenador';
}

function pintarPasos() {
  const s = sistema();
  const pasos = {
    android: `<ol class="lista-pasos">
        <li>Abre esta página con <b>Chrome</b>.</li>
        <li>Toca el menú <b>⋮</b> de arriba a la derecha.</li>
        <li>Elige <b>Instalar aplicación</b> (o <b>Añadir a pantalla de inicio</b>) y confirma.</li>
      </ol>`,
    ios: `<ol class="lista-pasos">
        <li>Abre esta página con <b>Safari</b>.</li>
        <li>Toca el botón <b>Compartir</b> (el cuadrado con una flecha hacia arriba).</li>
        <li>Elige <b>Añadir a pantalla de inicio</b> y toca <b>Añadir</b>.</li>
      </ol>`,
    ordenador: `<ol class="lista-pasos">
        <li>Abre esta página con <b>Chrome</b> o <b>Edge</b>.</li>
        <li>Pulsa el icono de instalar que aparece a la derecha de la barra de direcciones (o menú ⋮ → <b>Instalar ComplexTraining</b>).</li>
        <li>Para el móvil, abre esta misma dirección en el teléfono.</li>
      </ol>`
  };
  const otros = Object.keys(pasos).filter(k => k !== s);
  const nombres = { android: 'Android', ios: 'iPhone', ordenador: 'ordenador' };
  $('#pasos-instalar').innerHTML = `
    ${avisoInstalar ? '<p class="pequeno">O hazlo a mano:</p>' : ''}
    ${pasos[s]}
    ${otros.map(k => `<details class="otros-pasos"><summary>En ${nombres[k]}</summary>${pasos[k]}</details>`).join('')}
    <p class="pequeno">Dirección para el móvil: <b class="direccion">${escapar(location.origin + location.pathname.replace(/index\.html$/, ''))}</b></p>`;
}

window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  avisoInstalar = e;
  $('#boton-instalar').hidden = false;
  pintarPasos();
});

window.addEventListener('appinstalled', () => {
  avisoInstalar = null;
  $('#boton-instalar').hidden = true;
  $('#pasos-instalar').innerHTML = '<p class="aviso-ok">Instalada. Ya la tienes con su icono junto a tus otras apps.</p>';
});

/* ---------- Arranque ---------- */

insertarDefsIconos();
ponerIconos();
aplicarTema();
$('#cambiar-tema').addEventListener('click', () => {
  const actual = localStorage.getItem(CLAVE_TEMA) || 'auto';
  localStorage.setItem(CLAVE_TEMA, TEMAS[(TEMAS.indexOf(actual) + 1) % TEMAS.length]);
  aplicarTema();
});
$('#boton-instalar').addEventListener('click', async () => {
  if (!avisoInstalar) return;
  avisoInstalar.prompt();
  await avisoInstalar.userChoice;
  avisoInstalar = null;
  $('#boton-instalar').hidden = true;
  pintarPasos();
});
pintarPasos();
if (nubeConfigurada()) {
  clienteNube().auth.onAuthStateChange(evento => {
    if (evento === 'PASSWORD_RECOVERY') { modoCuenta = 'nueva'; setTimeout(() => pintarCuenta(), 0); }
  });
}
pintarCuenta(mensajeInicial);
if (['#cuenta', '#crear', '#olvido'].includes(location.hash)) document.querySelector('#cuenta').scrollIntoView();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
