/* Pantalla de bienvenida y ayudas: cada botón .ayuda[data-ayuda] abre su explicación. */

const CLAVE_BIENVENIDA = 'conplex.bienvenidaVista.v1';

const AYUDAS = {
  readiness: {
    titulo: 'Readiness: cómo de preparado estás',
    texto: `<p>Es la pregunta clave de la app: <b>¿cómo de preparado te sientes para entrenar hoy?</b> Mide tu estado general (cuerpo, cabeza, sueño, estrés…), no solo las piernas.</p>
      <ul><li><b>A tope (5):</b> listo para superar tus límites.</li><li><b>Bien (4):</b> para un entreno duro.</li><li><b>Normal (3):</b> para un entreno normal.</li><li><b>Flojito (2):</b> solo para algo ligero.</li><li><b>Fatal (1):</b> no estás para entrenar.</li></ul>
      <p>Apúntalo cada día a la misma hora y antes de entrenar, para que los días sean comparables.</p>`
  },
  rendimiento: {
    titulo: 'Rendimiento',
    texto: `<p>Dice si tu forma real va a mejor, igual o a peor, según tus resultados.</p>
      <p>Compara un entreno que repitas a menudo o un test de 20–30 min: <b>mismos vatios con menos esfuerzo, o más vatios con el mismo esfuerzo, es mejorar</b>. Si cuesta más mover lo mismo, es empeorar.</p>`
  },
  sensaciones: {
    titulo: 'Sensaciones del entreno',
    texto: `<p>Opcional, después de entrenar: <b>cómo te has sentido</b> en el entreno, no lo duro que ha sido. Un paseo puede tener malas sensaciones y unas series durísimas, muy buenas.</p>
      <p>Normalmente van de la mano con el readiness. Si varias veces salen bastante peores, la app te avisa: suele ser fatiga que todavía no se ve en el readiness.</p>`
  },
  nota: {
    titulo: 'Nota',
    texto: `<p>Apunta lo que explique cómo estás: sueño, trabajo, estrés, molestias… El cuerpo suma todo el estrés, no solo el del entreno, y la nota te ayuda a entender los días raros cuando mires el histórico.</p>`
  },
  recomendacion: {
    titulo: 'Entreno recomendado',
    texto: `<p>Sale del <b>cuadrante</b> en el que estás (readiness frente a rendimiento) y se ajusta con cómo te has levantado hoy:</p>
      <ul><li>Fatal: como mucho, recuperación activa.</li><li>Flojito: como mucho, fondo aeróbico.</li><li>Normal o mejor: lo que marque el cuadrante.</li></ul>
      <p>Si se ha rebajado, verás el aviso <i>"Rebajado por cómo te has levantado hoy"</i>.</p>`
  },
  aviso: {
    titulo: 'Aviso importante',
    texto: `<p><b>Esto no es una ciencia exacta.</b> ComplexTraining te propone un sistema de entrenamiento en el que el máximo protagonista eres tú y tus propias sensaciones, como creemos que debe ser. Las recomendaciones son orientativas: salen de lo que tú apuntas y de unas reglas sencillas, y no pueden conocer todo lo que pasa en tu cuerpo y en tu vida. Si un día tus sensaciones te dicen otra cosa, hazles caso.</p>
      <p><b>No es consejo médico.</b> La app no diagnostica ni trata ninguna enfermedad o lesión, y no sustituye la valoración de un médico, fisioterapeuta o entrenador titulado. Antes de empezar o cambiar un plan de entrenamiento, sobre todo si tienes alguna patología, tomas medicación o llevas tiempo sin entrenar, consulta con un profesional sanitario; un reconocimiento médico deportivo es muy recomendable.</p>
      <p><b>Para de entrenar y pide ayuda</b> si notas dolor u opresión en el pecho, falta de aire desproporcionada, mareo, palpitaciones o cualquier síntoma extraño. En una urgencia, llama al 112.</p>
      <p><b>Tu responsabilidad.</b> Usas la app y sigues sus recomendaciones bajo tu propia responsabilidad. Sus autores no se hacen responsables de lesiones, daños o perjuicios derivados de su uso.</p>
      <p><b>Privacidad.</b> Tus datos se guardan en este dispositivo, en el almacenamiento del navegador. Si inicias sesión en "Cuenta en la nube", también se guardan en tu cuenta privada, donde solo tú puedes verlos. La app no usa cookies de seguimiento ni analítica y no comparte tus datos con nadie. Las copias de seguridad que hagas las guardas o envías tú.</p>`
  },
  fuerza: {
    titulo: 'Complemento de fuerza',
    texto: `<p>La fuerza se suma al entreno de bici del día; no lo sustituye. Sesiones por semana según la fase: <b>Base 2</b>, <b>Específica 1</b>, <b>Competición 1</b> (sin fase, 1).</p>
      <ul><li>Solo se propone si te levantas Normal o mejor y no vas cargado (readiness de la semana bajo o una bajada acusada).</li><li><b>Piernas</b> solo en días suaves (fondo o recuperación) y nunca a 3 días o menos de competir. Al día siguiente no habrá intensidad como principal.</li><li>En días de intensidad, <b>tren superior y core</b>.</li><li>Nunca dos días seguidos de fuerza.</li></ul>
      <p>Se propone como <b>doble sesión</b>: la bici por la mañana y la fuerza por la tarde, con al menos 6 horas entre las dos.</p>
      <p>Para que la app sepa cuántas llevas, apunta la sesión como entreno hecho (si ese día ya has apuntado la bici, como 2ª sesión).</p>`
  },
  doble: {
    titulo: 'Doble sesión',
    texto: `<p>Algunos días entrenas dos veces, por ejemplo <b>bici por la mañana y fuerza por la tarde</b>. Apunta la primera como siempre y pulsa <b>Añadir 2ª sesión</b> para la otra, con su duración y su dureza.</p>
      <ul><li>La <b>carga del día</b> es la suma de las dos (minutos × dureza de cada una).</li><li>Las dos cuentan en el resumen de la semana, en el calendario (dos puntos) y en el reparto de tu fase.</li><li>Si una de las dos es <b>fuerza de piernas</b>, al día siguiente no habrá intensidad como entreno principal.</li></ul>
      <p>La app te propone una doble sesión cuando toca fuerza esa semana y te levantas Normal o mejor, dejando <b>al menos 6 horas</b> entre las dos. Con Flojito o Fatal, o si vas cargado, no la propone. Si ya has programado una fuerza, respeta la que has elegido.</p>`
  },
  fase: {
    titulo: 'Fase de la temporada',
    texto: `<ul><li><b>Base:</b> lo principal es el fondo aeróbico.</li><li><b>Específica:</b> lo principal son los tempos y umbrales.</li><li><b>Competición:</b> lo principal son las series de intensidad.</li></ul>
      <p>La fase <b>nunca se salta la recuperación</b>: solo elige entre los entrenos que ya permiten tu cuadrante y cómo te has levantado. Si vas cargado, manda descansar.</p>
      <p>Los otros estímulos no desaparecen: si uno lleva más de una semana sin hacerse y está por debajo de su parte, ese día te lo propone para no perder la adaptación. Para eso usa el entreno que apuntas como hecho.</p>`
  },
  programado: {
    titulo: 'Entreno programado',
    texto: `<p>Elige lo que tocaba hoy en tu plan. Al apuntar cómo te has levantado, la app te dice si es adecuado:</p>
      <ul><li><b>Adecuado para hoy:</b> es lo recomendado, otra opción que vale hoy o algo más suave.</li><li><b>Puedes, pero con cuidado:</b> por ejemplo, tu readiness ha caído mucho de un día para otro o ayer hiciste fuerza de piernas.</li><li><b>No es adecuado hoy:</b> es más de lo que permite cómo te has levantado, o tu media de la semana está muy por debajo de tu normal.</li></ul>
      <p><b>Doble sesión:</b> puedes elegir dos entrenos. La app valora cada uno y también los dos juntos: si solo encaja uno, te dice cuál. Con Flojito, Fatal o si vas cargado, mejor una sola sesión.</p>
      <p>Mira lo mismo que las gráficas de readiness (agudo, basal y delta) y tu cuadrante. Es una sugerencia: decides tú.</p>
      <p>Vale solo para hoy; mañana eliges de nuevo. Toca otra vez para quitarlo.</p>`
  },
  hecho: {
    titulo: 'Entreno que has hecho',
    texto: `<p>Apunta qué hiciste de verdad, cuánto duró y cómo de duro fue. Es opcional y se rellena después de entrenar.</p>
      <p>La <b>dureza</b> es la de <b>toda la sesión</b>, con calentamiento y vuelta a la calma: 1 si no te has cansado nada, 10 si no podías haber hecho más. Valórala con calma, <b>entre 30 minutos y 1 hora después</b> de acabar, no por cómo ibas en el peor momento. Si dudas, compárala con otros entrenos tuyos.</p>
      <p>Para la <b>fuerza</b> funciona igual: cuenta la duración y la dureza de toda la sesión.</p>
      <p>La <b>carga</b> es minutos × dureza (por ejemplo, 90 min a dureza 5 = 450). Así ves en el resumen de la semana cuánto entrenas y si coincide con lo que te recomendaba la app.</p>
      <p>Mira siempre la carga <b>junto a la dureza</b>: 4 horas a dureza 3 (720) dan más carga que 1 hora a tope (600), pero no son el mismo estímulo.</p>`
  },
  series: {
    titulo: 'Dureza de las series',
    texto: `<p>Solo sale en <b>Tempo</b> y <b>Series VO2max</b>, y es opcional. Toca un número por cada serie o bloque, en orden: por ejemplo 7, 8 y 9.</p>
      <p>Puntúa lo que te ha costado <b>esa serie entera</b>, sin contar el descanso. La app saca la <b>media</b> (cómo de duro ha sido el trabajo) y la <b>máxima</b> (cuánto margen te quedaba en la peor).</p>
      <p><b>No cambia la carga</b>, que sale de la dureza de toda la sesión. Es normal que las series sean un 9 y la sesión entera un 7.</p>`
  },
  semana: {
    titulo: 'Tus últimos 7 días',
    texto: `<ul><li><b>Días apuntados:</b> cuántos de los últimos 7 has registrado. Cuantos más, más fiables las medias.</li><li><b>Readiness medio:</b> la media de la semana y si sube o baja frente a la semana anterior.</li><li><b>Cuadrante habitual:</b> en el que más días has estado.</li><li><b>Entrenado:</b> tiempo total, carga (minutos × dureza) y dureza media de los entrenos que hayas apuntado. En la dureza media pesan más los entrenos más largos.</li></ul>`
  },
  calendario: {
    titulo: 'Calendario',
    texto: `<p>Cada día lleva el color de cómo te levantaste: del rojo (Fatal) al verde (A tope). El puntito indica que apuntaste el entreno hecho.</p>
      <p>Toca un día para ver su detalle, editarlo o borrarlo. Si no lo apuntaste, puedes hacerlo desde ahí.</p>`
  },
  plan: {
    titulo: 'Plan de la semana previa',
    texto: `<p>Una guía orientativa para la última semana antes de competir, con las ideas básicas del afinamiento:</p>
      <ul><li>Mantener la frecuencia de entreno y bajar el volumen (más si llegas con fatiga).</li><li>Un día de intensidad a mitad de semana, exigente pero sin llegar a tope.</li><li>No pasar más de 3 días sin algo de intensidad.</li><li>Activación corta el día antes.</li></ul>
      <p>Cómo te levantas cada día sigue mandando: si estás Flojito o Fatal, hazlo más suave.</p>`
  },
  alternativas: {
    titulo: 'Otras opciones válidas hoy',
    texto: `<p>El entreno de arriba es el que mejor encaja con tu estado. Estas son otras opciones que también respetan tu recuperación, para que elijas según lo que pida tu preparación (un test, una salida larga, una carrera cerca…).</p>
      <ul><li>Si vas cargado (readiness bajo), solo salen opciones <b>igual o más suaves</b>.</li><li>Si estás normal o fresco, puede salir alguna de intensidad parecida.</li><li>Nunca sale nada más duro de lo que permite cómo te has levantado hoy.</li></ul>`
  },
  grupeta: {
    titulo: 'Con la grupeta',
    texto: `<p>El mismo entreno, contado como una salida con tu grupo o con amigos. No hace falta que sea exacto: lo importante es que el <b>esfuerzo</b> se parezca.</p>
      <ul><li><b>Habla tu respiración:</b> charlar sin parar es suave, frases cortas es tempo y palabras sueltas son series.</li><li><b>Si el grupo va más fuerte que tu entreno,</b> ponte a rueda, sáltate relevos o deja que se vaya.</li><li><b>Si va más flojo,</b> da relevos más largos o alarga la vuelta al llegar.</li></ul>
      <p>En <b>Entreno profesional equivalente</b> tienes cómo lo llamaría un entrenador, el estímulo que recibe tu cuerpo y las mejoras que buscas.</p>
      <p>La dureza que se indica es orientativa. Después apunta la que hayas sentido tú, en toda la sesión.</p>
      <p>En la carretera, la seguridad va primero: nada de picarse con tráfico, en cruces ni bajando.</p>`
  },
  cuadrante: {
    titulo: 'Matriz de 9 cuadrantes',
    texto: `<p>Cruza dos cosas: tu <b>readiness</b> de la última semana frente a lo normal en ti (columnas: bajo, normal, alto) y tu <b>rendimiento</b> (filas: mejora arriba, estable en medio, empeora abajo).</p>
      <p>Cada casilla describe qué te está pasando (bloque de carga, buena adaptación, sobreentrenamiento…) y qué conviene hacer. Lo ideal es pasar la mayor parte del tiempo en el 2.</p>`
  },
  tendencia: {
    titulo: 'Tendencia',
    texto: `<p>Resume en una frase dónde estás y hacia dónde vas:</p>
      <ul><li><b>Dónde:</b> si tu media de la última semana está por encima o por debajo de tu nivel habitual.</li><li><b>Hacia dónde:</b> el delta, cuánto ha cambiado tu media de la semana desde ayer. Si sube, te recuperas; si baja, te fatigas.</li></ul>
      <p>Si el delta cae 0,3 o más en un día, la app te avisa para que bajes la carga, aunque sigas por encima de tu normal. Y si llevas 4 semanas casi siempre por encima o por debajo de tu zona normal, también te lo dice.</p>`
  },
  hoy: {
    titulo: 'Hoy',
    texto: `<p>Tu readiness de hoy convertido en número: A tope 5, Bien 4, Normal 3, Flojito 2, Fatal 1. Un día suelto dice poco; lo importante son las medias.</p>
      <p>Regla práctica: haz como mucho un escalón más de cómo te levantas. Si dudas entre dos niveles no pasa nada: si un día te pasas, al día siguiente lo verás en tu readiness y la app ajustará. Siempre puedes hacer menos de lo que te propone.</p>`
  },
  agudo: {
    titulo: 'Agudo · 7',
    texto: `<p>Media de tus <b>últimos 7 registros</b>. Es cómo has estado esta última semana. Se usa una semana entera para que siempre entren días laborables y fin de semana.</p>`
  },
  basal: {
    titulo: 'Basal · 90',
    texto: `<p>Media de tus <b>últimos 90 registros</b> (unos 3 meses). Es tu nivel normal: hay gente que suele estar en 3 y gente que suele estar en 4. Por eso la app te compara contigo mismo y no con un número fijo.</p>
      <p>Al principio no es fiable: necesita 1 o 2 meses de datos. Y es normal que cambie un poco con las estaciones: en verano (calor, peor sueño) y con mucho frío suele bajar, y en primavera y otoño sube algo.</p>`
  },
  diferencia: {
    titulo: 'Diferencia (agudo − basal)',
    texto: `<p>Cuánto se separa tu última semana de tu nivel normal.</p>
      <ul><li><b>Positiva:</b> estás más fresco de lo habitual.</li><li><b>Negativa:</b> estás más cansado de lo habitual.</li></ul>
      <p>A partir de ±0,5 la app lo considera readiness alto o bajo en la matriz. Lo normal es moverse dentro de esa zona: si estás siempre por encima, puedes entrenar más duro; si estás siempre por debajo, acabará bajando el rendimiento.</p>`
  },
  deltaDiario: {
    titulo: 'Delta',
    texto: `<p>Cuánto ha cambiado hoy tu media de la semana (agudo) respecto a ayer. Te dice si te estás <b>recuperando</b> o <b>fatigando</b>, estés por encima o por debajo de tu normal.</p>
      <ul><li><b>Positivo:</b> te estás recuperando.</li><li><b>Negativo:</b> te estás fatigando.</li><li><b>Hasta ±0,2:</b> lo normal.</li><li><b>−0,3 o menos:</b> bajada muy fuerte. Suele venir de algo más que el entreno (sueño, estrés, un virus): ajusta la carga ya, aunque todavía estés por encima de tu normal.</li></ul>
      <p>Sirve para adelantarte: si tras bajar la carga el delta pasa a positivo, vas por buen camino aunque sigas cansado.</p>`
  },
  deltaSemanal: {
    titulo: 'Delta semanal',
    texto: `<p>Compara la diferencia media de esta semana con la de la semana anterior. Es más lento que el delta: sirve para ver la tendencia de fondo.</p>
      <ul><li><b>Positivo:</b> te estás recuperando.</li><li><b>Negativo:</b> estás acumulando fatiga.</li></ul>
      <p>Aparece a partir del día 14 de registros.</p>`
  },
  competicion: {
    titulo: 'Próxima competición',
    texto: `<p>Si pones la fecha, en la semana previa la app te dice si necesitas <b>afinar</b> (bajar la carga para llegar fresco):</p>
      <ul><li>Si llegas con fatiga: baja el volumen un 40–60 %, mantén la frecuencia y algo de intensidad.</li><li>Si llegas bien: basta con bajar un poco el volumen (15–20 %).</li></ul>
      <p>En ciclismo, afinar más de una semana es raro.</p>`
  },
  recordatorio: {
    titulo: 'Recordatorio diario',
    texto: `<p>Abre Google Calendar con un evento que se repite cada día a la hora que elijas. Revisa que esté bien, pulsa <b>Guardar</b> y te avisará cada día para apuntar tu readiness.</p><p>Si quieres cambiar la hora más adelante, edita o borra el evento en Google Calendar y crea uno nuevo.</p>`
  },
  graficaNiveles: {
    titulo: 'Gráfica de readiness',
    texto: `<p>Los <b>puntos</b> son cada día. La línea <b>naranja</b> es tu media de la última semana (agudo) y la <b>azul</b>, tu nivel normal (basal).</p>
      <p>Naranja por debajo de azul: más fatiga de lo habitual. Por encima: más fresco. Los huecos son días sin registrar.</p>`
  },
  graficaDeltas: {
    titulo: 'Agudo menos basal',
    texto: `<p>Cuánto se separa tu última semana de tu nivel normal. Por encima de 0, más fresco de lo habitual; por debajo, más cansado.</p>
      <p>La franja es la zona normal (± 0,5). Lo ideal es ir moviéndose dentro de ella: subes un poco, entrenas fuerte, bajas un poco, aflojas, y vuelta a empezar.</p>`
  },
  graficaDelta: {
    titulo: 'Gráfica del delta',
    texto: `<p>La línea <b>azul</b> es el delta: cuánto cambia cada día tu media de la semana. Por encima de 0 te recuperas; por debajo, te fatigas.</p>
      <p>La franja es lo normal (± 0,2). Por debajo de −0,3 es una bajada muy fuerte: baja la carga ya. La gris discontinua es el delta semanal, más lento.</p>`
  },
  copia: {
    titulo: 'Copia de seguridad',
    texto: `<p>Tus datos viven solo en este navegador. Si se borran los datos del navegador o cambias de móvil, se pierden.</p>
      <p><b>Exportar</b> guarda un archivo con todo; <b>Importar</b> lo recupera. La app te avisa si pasan 30 días sin copia.</p>`
  },
  nube: {
    titulo: 'Cuenta en la nube',
    texto: `<p>Si inicias sesión, tus días se guardan también en tu cuenta (Supabase). Así no los pierdes si cambias de móvil y puedes verlos en la <b>web de análisis</b> con gráficas más completas.</p>
      <p>La app sigue funcionando sin conexión: guarda en el dispositivo y sube los cambios en cuanto puede. Si el mismo día se cambia en dos sitios, se queda la versión más reciente.</p>
      <p>Solo tú puedes ver tus datos: cada cuenta ve únicamente lo suyo.</p>`
  }
};

function abrirAyuda(clave) {
  const a = AYUDAS[clave];
  if (!a) return;
  const d = $('#dialogo-ayuda');
  d.querySelector('.dialogo-titulo').textContent = a.titulo;
  d.querySelector('.dialogo-texto').innerHTML = a.texto;
  d.showModal();
}

function botonAyuda(clave) {
  return `<button type="button" class="ayuda" data-ayuda="${clave}" aria-label="Ayuda: ${AYUDAS[clave]?.titulo || ''}">${icono('interrogacion')}</button>`;
}

function prepararAyudas() {
  document.querySelectorAll('button.ayuda:not(:has(svg))').forEach(b => {
    b.innerHTML = icono('interrogacion');
    b.setAttribute('aria-label', 'Ayuda: ' + (AYUDAS[b.dataset.ayuda]?.titulo || ''));
  });
  // delegación: también funciona con los botones que se pintan después (métricas, recomendación…)
  document.addEventListener('click', e => {
    const b = e.target.closest('button[data-ayuda]');
    if (b) { e.preventDefault(); e.stopPropagation(); abrirAyuda(b.dataset.ayuda); }
  }, true);
  document.querySelectorAll('dialog').forEach(d => {
    d.addEventListener('click', e => { if (e.target === d) d.close(); }); // tocar fuera cierra
    d.querySelectorAll('[data-cerrar]').forEach(c => c.addEventListener('click', () => d.close()));
  });
  $('#abrir-bienvenida').addEventListener('click', () => $('#bienvenida').showModal());
  $('#bienvenida').addEventListener('close', () => localStorage.setItem(CLAVE_BIENVENIDA, '1'));
  if (!localStorage.getItem(CLAVE_BIENVENIDA)) $('#bienvenida').showModal();
}
