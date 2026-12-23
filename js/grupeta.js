/*
 * EQUIVALENTES EN GRUPETA (pedido por Juan, 23-12-2026)
 * Cada entreno de la app, contado como una salida con la grupeta o con amigos.
 * La app es para aficionados: la salida va de título y el entreno profesional al
 * que equivale va como información adicional, con su estímulo y sus adaptaciones.
 * Es solo texto: no cambia la recomendación, la carga ni lo que se guarda.
 *
 *   titulo      -> nombre de la salida, que es lo que se recomienda en Hoy (en descanso, el del entreno)
 *   resumen     -> la salida en una frase
 *   nota        -> aviso cuando no existe una salida en bici equivalente
 *   actividades -> { nombre, datos, que, papel, ojo }; la primera sale abierta en Hoy
 *   (la fuerza no está aquí a propósito: Juan la quiere como entreno de fuerza, sin equivalente)
 *   pro         -> [{ nombre, zona, estimulo, adaptaciones, senal }]
 *                  (series tiene dos: Series 1 y Series 2; las dos se apuntan como "series")
 */
const GRUPETA = {
  descanso: {
    titulo: 'Descanso',
    nota: 'Hoy no hay salida equivalente: si la grupeta sale, deja que se vayan sin ti.',
    actividades: [
      { nombre: 'Solo el café', datos: 'Sin bici',
        que: 'Quedas con el grupo antes o después de su salida, sin montar. También vale para limpiar la bici, revisar las ruedas o elegir la próxima ruta entre todos.',
        papel: 'Ver a los amigos sin sumar cansancio.',
        ojo: 'El «salgo un rato y voy suave» casi nunca acaba siendo suave.' }
    ],
    pro: [{ nombre: 'Descanso', zona: 'Sin entrenar',
      estimulo: 'Ninguno, y es a propósito.',
      adaptaciones: ['Tu cuerpo asimila los entrenos anteriores: es descansando cuando mejoras.', 'Los músculos se reparan y rellenan sus reservas de energía.'],
      senal: 'Mañana te levantas con más ganas y las piernas menos pesadas.' }]
  },
  recuperacion: {
    titulo: 'El paseo del café',
    resumen: '30–60 min llanos, charlando con amigos o solo.',
    actividades: [
      { nombre: 'El paseo del café', datos: '30–60 min · llano · dureza 1–2',
        que: 'Vuelta corta y llana hasta una cafetería y vuelta a casa, charlando con amigos o solo. Nadie mira la velocidad y se espera a todo el mundo.',
        papel: 'Ve a rueda, con un desarrollo ligero y sin tirar del grupo. Tienes que poder hablar sin parar.',
        ojo: 'Si el grupo se anima, date la vuelta. Al llegar a casa debes estar mejor que al salir.' }
    ],
    pro: [{ nombre: 'Recuperación activa', zona: 'Zona 1–2',
      estimulo: 'Muy pequeño: mover las piernas sin añadir cansancio.',
      adaptaciones: ['Casi no crea mejoras por sí sola: su trabajo es dejarte asimilar los entrenos anteriores.', 'Mantienes el hábito y la soltura en la bici.'],
      senal: 'Llegas a casa con las piernas más sueltas que al salir.' }]
  },
  fondo: {
    titulo: 'La salida de fin de semana, todos juntos',
    resumen: '2–4 h, relevos suaves y nadie ataca. O la ruta del almuerzo.',
    actividades: [
      { nombre: 'Todos juntos', datos: '2–4 h · llano u ondulado · dureza 3–4',
        que: 'La salida clásica del fin de semana: ritmo constante, relevos suaves de 1–2 min y nadie ataca. En las subidas cada uno va a su paso y arriba se espera a todos.',
        papel: 'Da tus relevos sin acelerar al ponerte delante. Debes poder hablar con frases enteras, también cuesta arriba. Come y bebe desde la primera hora.',
        ojo: 'A rueda se gasta bastante menos, más o menos entre un 20 y un 30 %. Si vas siempre detrás, quizá te quedes corto; si el grupo se pica, deja que se vaya.' },
      { nombre: 'La ruta del almuerzo', datos: '2–4 h de pedaleo · dureza 3–4',
        que: 'Vais a almorzar a un pueblo y volvéis por otra carretera. Rodáis tranquilos a la ida y a la vuelta, con una parada en medio.',
        papel: 'Mantén el mismo ritmo a la ida y a la vuelta. Los primeros 10 min después de parar, muy suaves.',
        ojo: 'Cuenta solo el tiempo de pedaleo. Y la vuelta no es una carrera hasta casa.' }
    ],
    pro: [{ nombre: 'Fondo aeróbico', zona: 'Zona 2',
      estimulo: 'Mucho tiempo seguido a intensidad suave.',
      adaptaciones: ['Más mitocondrias, las «centrales de energía» de tus músculos.', 'Más vasos sanguíneos pequeños que llevan oxígeno a las piernas.', 'Usas mejor la grasa como combustible y guardas el azúcar para cuando aprietas.', 'El corazón mueve más sangre en cada latido.'],
      senal: 'Haces la misma ruta con menos pulso y llegas más entero a la última hora.' }]
  },
  tempo: {
    titulo: 'Relevos a buen ritmo',
    resumen: '2–3 bloques de 10–20 min a relevos. O un puerto a ritmo, sin ataques.',
    actividades: [
      { nombre: 'Relevos a buen ritmo', datos: '2–3 bloques de 10–20 min · dureza 5–7',
        que: 'De 3 a 6 amigos de nivel parecido, en una carretera llana y tranquila. Durante el bloque rodáis en fila con relevos de 1–3 min, alegres pero sin tirones. Entre bloques, 5–10 min suaves y todos juntos.',
        papel: 'Delante, ritmo firme que solo te deje decir frases cortas; a rueda, recuperas un poco sin dejar de pedalear.',
        ojo: 'Si alguien se descuelga, el ritmo es demasiado alto. Quien vaya justo puede saltarse relevos.' },
      { nombre: 'Un puerto a ritmo, sin ataques', datos: '1–3 subidas de 10–20 min · dureza 5–7',
        que: 'Subís un puerto a ritmo constante, cada uno al suyo, y os reagrupáis arriba. Es lo más fácil si en el grupo hay niveles distintos, porque en la subida casi no importa ir a rueda.',
        papel: 'Empieza un punto más suave de lo que te pide el cuerpo y termina igual o algo más fuerte.',
        ojo: 'No sigas al que ataca abajo: eso ya es otro entreno. La bajada, tranquila.' }
    ],
    pro: [{ nombre: 'Tempo / umbral', zona: 'Zona 3–4',
      estimulo: 'Bloques largos a un ritmo exigente, pero que puedes sostener.',
      adaptaciones: ['Sube tu umbral: el ritmo a partir del cual el cansancio se dispara.', 'Tus músculos aprovechan mejor el lactato en vez de acumularlo.', 'Guardas más energía en las piernas para esfuerzos largos.'],
      senal: 'Aguantas más tiempo tirando del grupo y subes los puertos más rápido con el mismo esfuerzo.' }]
  },
  series: {
    titulo: 'Salida de piques y ataques',
    resumen: 'Ataques, escapadas a la caza y 4–6 repechos fuertes de 3–5 min. O un puerto o varios a tope.',
    actividades: [
      { nombre: 'Series 1: puerto o puertos a tope', datos: '1 puerto largo o 2–3 más cortos · dureza 8–9',
        que: 'Elegís un puerto, o varios en la misma ruta, y cada uno lo sube a tope a su nivel. Arriba os reagrupáis y seguís suaves hasta el siguiente o hasta casa. Antes, 15–20 min de calentamiento.',
        papel: '«A tope» es el ritmo más fuerte que puedas mantener hasta la cima. Sal un punto por debajo y aprieta en el último tercio.',
        ojo: 'Si el puerto es largo, con uno basta. Déjalo para los días que te levantas Bien o A tope; si estás Normal, mejor Series 2. Y baja siempre tranquilo.' },
      { nombre: 'Series 2: repechos fuertes', datos: '4–6 repechos de 3–5 min · dureza 8–9',
        que: 'Subidas más cortas y más intensas. Atacáis el repecho desde abajo y cada uno sube fuerte a su nivel; después, 3–4 min suaves hasta reagruparos. En llano, escapadas a la caza de 3–4 min cambiando los papeles. Antes, 15–20 min de calentamiento.',
        papel: 'Arriba solo te salen palabras sueltas, y el último repecho debe ser como el primero. Si persigues, da relevos: a rueda no es una serie.',
        ojo: 'Solo en carreteras tranquilas, sin cruces ni semáforos, y nunca bajando. El sprint al cartel del pueblo dura segundos y no sustituye a estas series.' }
    ],
    pro: [
      { nombre: 'Series 1: esfuerzos largos a tope', zona: 'Zona 4–5, según lo largo que sea el puerto',
        estimulo: 'Un esfuerzo largo y seguido, cerca de tu máximo.',
        adaptaciones: ['Sube tu umbral: el ritmo fuerte que puedes sostener.', 'Sube también tu VO2máx, sobre todo si los puertos son cortos y repites.', 'Aprendes a repartir las fuerzas hasta la cima.'],
        senal: 'Subes tu puerto de siempre en menos tiempo.' },
      { nombre: 'Series 2: series de VO2max', zona: 'Zona 5 · 3–5 min',
        estimulo: 'Esfuerzos cortos y muy intensos, con el corazón y la respiración casi al máximo.',
        adaptaciones: ['Sube tu VO2máx, tu techo aeróbico.', 'Toleras mejor los esfuerzos que queman en las piernas.', 'Te recuperas antes entre un ataque y el siguiente.'],
        senal: 'Respondes a los cambios de ritmo sin quedarte vacío.' }
    ]
  },
  caminar: {
    titulo: 'Caminata en familia o con amigos',
    resumen: '1–3 h a pie por el campo o la montaña, a ritmo de conversación.',
    actividades: [
      { nombre: 'Caminata en familia o con amigos', datos: '1–3 h · campo o montaña · dureza 2–3',
        que: 'Cambiáis la bici por las botas: una ruta circular por el campo con la familia, el grupo o quien no monta en bici, con el almuerzo en la mochila.',
        papel: 'Ritmo de conversación, también en las cuestas.',
        ojo: 'Si no sueles andar, empieza por una hora: las bajadas largas dejan agujetas.' }
    ],
    pro: [{ nombre: 'Caminar (entreno adaptativo)', zona: 'Intensidad suave',
      estimulo: 'Tiempo de actividad suave, de pie y cargando tu propio peso.',
      adaptaciones: ['Suma base aeróbica con muy poca fatiga.', 'Da a huesos y tendones un estímulo que la bici casi no les da.', 'Trabaja músculos que el pedaleo apenas usa.'],
      senal: 'Caminas varias horas sin agujetas al día siguiente.' }]
  }
};

const tituloSalida = tipo => GRUPETA[tipo]?.titulo || ENTRENOS[tipo].titulo;
/* Solo si la salida se llama distinto que el entreno (en descanso y fuerza es lo mismo). */
const tieneSalida = tipo => tituloSalida(tipo) !== ENTRENOS[tipo].titulo;

const resumenSalida = tipo => GRUPETA[tipo]?.resumen || ENTRENOS[tipo].detalle;
/* Cambia en un texto de la recomendación el nombre del entreno profesional por el de la salida. */
const CON_SALIDA = ['recuperacion', 'fondo', 'tempo', 'series'];
const conSalidas = texto => CON_SALIDA.reduce((t, k) => t.replace(new RegExp(ENTRENOS[k].titulo, 'gi'), `«${tituloSalida(k)}»`), texto || '')
  .replace(/^Caminar por/, `«${tituloSalida('caminar')}» por`);
const equivaleA = tipo => tieneSalida(tipo) ? `<span class="equivale">Equivale a ${ENTRENOS[tipo].titulo}</span>` : '';

function pintarActividadGrupeta(a, abierta) {
  return `<details class="grupeta-actividad"${abierta ? ' open' : ''}>
      <summary><span><b>${a.nombre}</b><small>${a.datos}</small></span></summary>
      <p>${a.que}</p>
      <p><b>Tu papel:</b> ${a.papel}</p>
      <p><b>Ojo:</b> ${a.ojo}</p>
    </details>`;
}

/* «Qué estás entrenando»: el entreno profesional, a la vista; estímulo y adaptaciones, al abrirlo. */
function pintarProfesional(tipo) {
  const e = ENTRENOS[tipo], pro = GRUPETA[tipo].pro;
  return `<details class="grupeta-actividad grupeta-pro">
      <summary><span><small>${tieneSalida(tipo) ? 'Entreno profesional equivalente' : 'Qué consigues'}</small><b>${e.titulo}</b><small>${e.objetivo}</small><em>Ver estímulo y adaptaciones</em></span></summary>
      ${tieneSalida(tipo) ? `<p><b>En un plan de entrenamiento:</b> ${e.detalle}</p>` : ''}
      ${pro.map(p => `${pro.length > 1 ? `<h4>${p.nombre}</h4>` : ''}
      <p><b>Intensidad:</b> ${p.zona}</p>
      <p><b>Estímulo:</b> ${p.estimulo}</p>
      <p><b>Adaptaciones que buscas:</b></p>
      <ul>${p.adaptaciones.map(x => `<li>${x}</li>`).join('')}</ul>
      <p><b>Lo notarás en que:</b> ${p.senal[0].toLowerCase() + p.senal.slice(1)}</p>`).join('')}
      <p class="grupeta-pie">Las mejoras llegan con semanas de constancia y descanso, no con una sola salida.</p>
    </details>`;
}

/* Bloque «Con la grupeta» de un entreno. "abierta": enseña ya la primera actividad. */
function pintarGrupeta(tipo, { abierta = false, titulo = 'Con la grupeta' } = {}) {
  const g = GRUPETA[tipo];
  if (!g) return '';
  return `<div class="grupeta tipo-${tipo}">
    <p class="subtitulo">${icono('grupeta')}${titulo} ${botonAyuda('grupeta')}</p>
    ${g.nota ? `<p class="grupeta-nota">${g.nota}</p>` : ''}
    ${g.actividades.map((a, i) => pintarActividadGrupeta(a, abierta && i === 0)).join('')}
    ${pintarProfesional(tipo)}
  </div>`;
}
