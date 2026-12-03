// Refuerzo editorial, no preguntas oficiales ni predicción del examen.
// Reejecución segura: conserva íntegramente las preguntas que ya existen.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const root = new URL('../', import.meta.url);
const file = new URL('data/questions.json', root);
const existing = JSON.parse(await readFile(file, 'utf8'));
const additions = [];
function add(law, article, prompt, correct, wrong, explanation) {
  const pci = law === 'ley-10-2015';
  const number = additions.filter(q => q.source.lawId === law).length + 1;
  const position = (number - 1) % 4;
  const options = wrong.slice(); options.splice(position, 0, correct);
  if (options.length !== 4 || new Set(options).size !== 4) throw Error(prompt);
  additions.push({
    id: `m3-${pci ? 'pci' : 'pi'}-20261203-${String(number).padStart(2, '0')}`,
    topicId: pci ? 'especifico-11' : 'especifico-28', prompt,
    options: options.map((text, i) => ({ id: 'abcd'[i], text })),
    correctOptionId: 'abcd'[position], explanation,
    source: { lawId: law, anchorId: `${law}-${article}`, reference: `${pci ? 'Ley 10/2015' : 'Texto refundido de la Ley de Propiedad Intelectual'} · ${article === 'dtcuarta' ? 'disposición transitoria cuarta' : `artículo ${article.slice(1)}`}`, url: `https://www.boe.es/buscar/act.php?id=${pci ? 'BOE-A-2015-5794' : 'BOE-A-1996-8930'}#${article === 'dtcuarta' ? 'dtcuarta' : article}` },
    origin: { type: 'generated_legislation', label: 'Refuerzo M3 · patrimonio inmaterial y propiedad intelectual', historical: false },
    active: true, optionCount: 4, createdAt: '2026-12-03',
    editorialReview: { status: 'reviewed-for-current-m3-bank', reviewedAt: '2026-12-03', reviewer: 'codex', note: 'Pregunta original de entrenamiento. Fuente legal y ancla comprobadas. No es una pregunta oficial.' }
  });
}
const pci = (article, ...args) => add('ley-10-2015', article, ...args);
const pi = (article, ...args) => add('rdleg-1-1996', article, ...args);
pci('a2', '¿Qué conjunto de elementos forma parte de la definición de patrimonio cultural inmaterial del artículo 2 de la Ley 10/2015?',
  'Usos, representaciones, expresiones, conocimientos y técnicas reconocidos como patrimonio cultural.',
  ['Edificios, yacimientos, objetos arqueológicos y colecciones reconocidos por su valor histórico.', 'Obras originales, derechos de explotación y prestaciones protegidas por la propiedad intelectual.', 'Fondos, documentos, expedientes y registros custodiados por las instituciones de archivo.'],
  'El artículo 2 se refiere a usos, representaciones, expresiones, conocimientos y técnicas que comunidades, grupos y, en algunos casos, individuos reconocen como su patrimonio cultural. No lo define por objetos, derechos de autor o fondos documentales.');
pci('a2', 'Según la Ley 10/2015, ¿quiénes reconocen las manifestaciones inmateriales como parte integrante de su patrimonio cultural?',
  'Las comunidades, los grupos y, en algunos casos, los individuos.',
  ['Los museos estatales y las comisiones que adquieren sus colecciones.', 'Los autores y las entidades que gestionan sus derechos de explotación.', 'Los órganos de la UNESCO mediante la inscripción en su lista mundial.'],
  'La definición legal sitúa el reconocimiento en comunidades, grupos y en algunos casos individuos. No exige una inscripción UNESCO previa ni lo reserva a museos o titulares de derechos de autor.');
pci('a2', '¿Cuál de estas manifestaciones está expresamente incluida en la enumeración de patrimonio cultural inmaterial de la Ley 10/2015?',
  'Los conocimientos y usos relacionados con la naturaleza y el universo.',
  ['Los edificios históricos que albergan colecciones permanentes de arte.', 'Los derechos de reproducción de una colección de fotografías originales.', 'Los fondos documentales de los órganos de la Administración estatal.'],
  'El artículo 2.d incluye los conocimientos y usos relacionados con la naturaleza y el universo. Los otros supuestos pertenecen a planos materiales, documentales o de propiedad intelectual; no sustituyen esa categoría legal.');
pci('a2', 'Una comunidad mantiene una elaboración culinaria transmitida entre generaciones. ¿Qué contempla expresamente la Ley 10/2015?',
  'La gastronomía, las elaboraciones culinarias y la alimentación.',
  ['La receta únicamente cuando haya sido registrada como patente.', 'El establecimiento hostelero como categoría de bien inmaterial.', 'La comercialización de alimentos como criterio suficiente de protección.'],
  'El artículo 2.f incluye gastronomía, elaboraciones culinarias y alimentación. No exige patente ni identifica la práctica cultural con el inmueble del restaurante o con la mera actividad comercial.');
pci('a2', '¿Qué tratamiento da el artículo 2 de la Ley 10/2015 a la toponimia tradicional?',
  'La incluye en las tradiciones y expresiones orales como instrumento de denominación geográfica.',
  ['La limita a los nombres comerciales inscritos en el Registro Mercantil.', 'La incorpora únicamente al régimen de protección de bienes inmuebles.', 'La excluye de las expresiones orales por carecer de autor identificado.'],
  'La letra a menciona expresamente la toponimia tradicional para concretar la denominación geográfica de los territorios. No requiere autor identificado ni se confunde con un nombre comercial.');
pci('a2', 'Un proyecto documenta cantos y danzas tradicionales y su transmisión comunitaria. ¿Cómo encaja en el artículo 2 de la Ley 10/2015?',
  'En las manifestaciones sonoras, música y danza tradicional, expresamente enumeradas.',
  ['En las colecciones museográficas, por el solo hecho de realizar grabaciones.', 'En la propiedad industrial, por tratarse de una técnica transmitida socialmente.', 'En las obras de autor, excluyendo por ello su dimensión de patrimonio inmaterial.'],
  'La letra i incluye manifestaciones sonoras, música y danza tradicional; la letra b incluye las artes del espectáculo. La grabación es un soporte documental: no transforma la práctica viva en una colección ni elimina posibles derechos concurrentes.');
pci('a3', 'Una comunidad modifica con el tiempo una celebración tradicional. ¿Qué principio de salvaguardia resulta relevante?',
  'El dinamismo propio de un patrimonio vivo, recreado y practicado en el presente.',
  ['La fijación de una versión histórica que impida posteriores cambios comunitarios.', 'La sustitución de la práctica por su documentación audiovisual en un archivo.', 'La atribución de la recreación de la práctica a los equipos técnicos del museo.'],
  'El artículo 3.g reconoce el dinamismo del patrimonio vivo y en cambio continuo. Salvaguardar no es congelar una versión ni sustituir a sus portadores por una grabación o una institución.');
pci('a3', 'Una organización invoca la tradición para mantener una actuación discriminatoria por razón de género. Según la Ley 10/2015:',
  'El carácter tradicional no ampara vulneraciones del principio de igualdad de género.',
  ['La inscripción patrimonial permite mantener la práctica sin aplicar ese principio.', 'La costumbre prevalece mientras la comunidad portadora no acuerde modificarla.', 'La discriminación queda legitimada si la manifestación tiene interés turístico.'],
  'El artículo 3.b exige igualdad y no discriminación y niega expresamente que la tradición ampare acciones contrarias a la igualdad de género. Ni una declaración ni el turismo dispensan de esa regla.');
pci('a4', 'Una danza requiere una plaza y determinados instrumentos tradicionales. ¿Qué actuación responde al artículo 4 de la Ley 10/2015?',
  'Velar por los espacios y soportes materiales asociados, permitiendo su mantenimiento, evolución y uso.',
  ['Separar los instrumentos de la práctica para que dejen de utilizarse en las celebraciones.', 'Considerar la plaza y los instrumentos ajenos a la salvaguardia por ser bienes materiales.', 'Sustituir la práctica por una exposición permanente de los instrumentos y sus fotografías.'],
  'El artículo 4 conecta la protección de lugares, espacios, itinerarios y soportes con la continuidad del bien inmaterial. La protección debe permitir su mantenimiento, evolución y uso habitual, sin prescindir de la normativa patrimonial aplicable.');
pci('a5', '¿Cuándo circunscribe la Ley 10/2015 la defensa frente a la exportación de un soporte material asociado a un bien inmaterial?',
  'Cuando su salida impida o desnaturalice la práctica cultural o sus valores para la comunidad de origen.',
  ['Cuando el soporte pueda ser reproducido mediante fotografías o grabaciones digitales.', 'Cuando el destino se encuentre fuera de la comunidad autónoma que lo conserva.', 'Cuando el objeto tenga un propietario privado y no pertenezca a una institución pública.'],
  'El artículo 5.3 atiende a si la salida al exterior del soporte impide o desnaturaliza la práctica o sus valores comunitarios. No basta la posibilidad de digitalizarlo, su propiedad privada o el cambio de comunidad autónoma.');
pci('a6', 'Quedan pocos artesanos que conocen una técnica tradicional. ¿Qué medida encaja especialmente en el artículo 6 de la Ley 10/2015?',
  'Apoyar iniciativas para transmitir a nuevas generaciones conocimientos, oficios y técnicas en peligro.',
  ['Limitar el conocimiento de la técnica a los técnicos que elaboran su documentación.', 'Reemplazar la enseñanza de la técnica por la venta de reproducciones industriales.', 'Suspender su práctica mientras no sea declarada patrimonio de la humanidad.'],
  'El artículo 6.2 contempla transmisión a nuevas generaciones y apoyo coordinado a iniciativas públicas y privadas. Documentar ayuda, pero no sustituye la continuidad del oficio; no hace falta esperar una declaración UNESCO.');
pci('a7', '¿Qué prevé la Ley 10/2015 respecto a educación y patrimonio cultural inmaterial?',
  'Procurar su conocimiento y respeto en las enseñanzas y en la formación permanente del profesorado.',
  ['Reservar su estudio a titulaciones universitarias de conservación y restauración.', 'Condicionar la enseñanza escolar a una previa inscripción en una lista UNESCO.', 'Sustituir la transmisión comunitaria por una formación impartida exclusivamente por museos.'],
  'El artículo 7.1 se dirige a administraciones educativas y universidades e incluye enseñanzas y formación permanente del profesorado. No elimina la transmisión comunitaria ni exige inscripción internacional.');
pci('a9', 'Un centro propone difundir íntegramente una manifestación patrimonial sin revisar derechos de terceros. ¿Qué exige el artículo 9 de la Ley 10/2015?',
  'Compatibilizar el acceso público con la esencia del bien, los derechos de terceros y los usos consuetudinarios.',
  ['Dar prioridad al acceso público sobre cualquier derecho que recaiga en grabaciones o actuaciones.', 'Permitir la difusión únicamente cuando el centro sea titular de todos los soportes materiales.', 'Sustituir el acceso público por la consulta reservada a investigadores acreditados.'],
  'El acceso a las manifestaciones no puede vulnerar su esencia y características ni los derechos de terceros, y respeta sus usos consuetudinarios. Patrimonio inmaterial no significa disponibilidad jurídica ilimitada de obras, actuaciones o grabaciones.');
pci('a12', '¿Mediante qué instrumento puede otorgarse la protección estatal como Manifestación Representativa del Patrimonio Cultural Inmaterial?',
  'Mediante real decreto, cuando concurren los presupuestos legales.',
  ['Mediante acuerdo del museo que documenta la manifestación.', 'Mediante inscripción directa acordada por la comunidad portadora.', 'Mediante autorización de una entidad de gestión de derechos.'],
  'El artículo 12.2 establece la declaración por real decreto para los bienes que reúnen las circunstancias del apartado 1. La comunidad participa, pero no sustituye el procedimiento estatal; las entidades de derechos no declaran patrimonio.');
pci('a12', 'En el procedimiento estatal de declaración de Manifestación Representativa, ¿cuál es el plazo máximo para resolver y notificar y qué efecto tiene el silencio?',
  'Doce meses y efecto desestimatorio.',
  ['Seis meses y efecto estimatorio.', 'Doce meses y efecto estimatorio.', 'Seis meses y efecto desestimatorio.'],
  'El artículo 12.4.e fija doce meses y silencio desestimatorio. Hay que separar el plazo de este procedimiento de la vigencia del Plan Nacional, que se regula en otro artículo.');
pci('a13', 'Según el artículo 13.4 de la Ley 10/2015, ¿qué vigencia y revisión prevé la ley para el Plan Nacional de Salvaguardia?',
  'Diez años de vigencia y revisión transcurridos los cinco primeros.',
  ['Cinco años de vigencia y revisión transcurridos los dos primeros.', 'Diez años de vigencia y revisión transcurridos los dos primeros.', 'Cinco años de vigencia y revisión al finalizar ese periodo.'],
  'La regla legal es diez años, con revisión a los cinco. No debe confundirse esa previsión con la fecha de aprobación de un plan concreto ni con el régimen transitorio de la ley.');
pci('a14', '¿Qué función atribuye la Ley 10/2015 al Inventario General de Patrimonio Cultural Inmaterial?',
  'Proporcionar información actualizada e identificar y documentar las manifestaciones que comprende.',
  ['Recaudar las remuneraciones por la comunicación pública de las manifestaciones inventariadas.', 'Sustituir los inventarios autonómicos por un registro de bienes muebles de titularidad estatal.', 'Determinar la titularidad de los derechos de autor sobre las tradiciones que se inscriben.'],
  'El artículo 14 configura un instrumento de información, identificación y documentación, alimentado con información estatal y autonómica. No es un registro de propiedad intelectual ni un sistema de recaudación de derechos.');
pci('a11', 'Según la Ley 10/2015, ¿a quién corresponde elevar a la UNESCO las propuestas de inclusión de bienes culturales inmateriales españoles?',
  'A la Administración General del Estado.',
  ['A la comunidad portadora por delegación de su ayuntamiento.', 'Al museo que custodie los soportes materiales asociados.', 'A la entidad de gestión que represente a sus intérpretes.'],
  'El artículo 11.4 atribuye a la Administración General del Estado la elevación de propuestas a la UNESCO. Eso no elimina las competencias autonómicas ni la participación de las comunidades portadoras.');
pi('a1', 'Una escritora termina una obra original y todavía no la ha inscrito en ningún registro. Según el TRLPI, la propiedad intelectual nace:',
  'Por el solo hecho de su creación.', ['Con su primera inscripción registral.', 'Con la publicación de la primera edición.', 'Con la firma de un contrato de explotación.'],
  'El artículo 1 sitúa el nacimiento del derecho en la creación. Registro, publicación y contrato pueden cumplir otras funciones, pero no son requisitos constitutivos generales del derecho de autor.');
pi('a5', '¿A quién considera autor el artículo 5 del TRLPI?',
  'A la persona natural que crea una obra literaria, artística o científica.',
  ['A la entidad que financia la creación de la obra y asume sus costes.', 'A la persona jurídica que inscribe la obra para su primera publicación.', 'A la entidad de gestión que autoriza las utilizaciones del repertorio.'],
  'Autor es la persona natural creadora. La ley permite beneficiar a personas jurídicas en casos expresamente previstos, pero financiar, inscribir o gestionar una obra no convierte por sí solo en su autor.');
pi('a10', '¿Qué requisito caracteriza a las creaciones protegidas por el artículo 10 del TRLPI?',
  'Ser originales y estar expresadas por algún medio o soporte, tangible o intangible.',
  ['Estar publicadas comercialmente y depositadas en una biblioteca pública.', 'Tener una finalidad artística profesional y generar ingresos a su creador.', 'Haber recibido una declaración administrativa de interés cultural.'],
  'El artículo 10 protege creaciones originales expresadas por cualquier medio o soporte. No exige comercialización, ingresos, profesionalidad o declaración de interés cultural. Una idea no expresada no equivale por sí sola a una obra.');
pi('a13', '¿Cuál de estos textos queda excluido de la propiedad intelectual por el artículo 13 del TRLPI?',
  'El texto de una disposición legal y su traducción oficial.',
  ['La introducción original de una monografía dedicada a esa disposición.', 'El comentario doctrinal publicado sobre la interpretación de esa disposición.', 'La ilustración original que acompaña una edición divulgativa de esa disposición.'],
  'La exclusión afecta, entre otros textos, a disposiciones legales o reglamentarias y sus traducciones oficiales. No se extiende automáticamente a comentarios, introducciones o ilustraciones originales de terceros.');
pi('a7', 'Dos dramaturgas crean una obra como resultado unitario de su colaboración. Según el TRLPI, los derechos sobre esa obra corresponden:',
  'A todas las coautoras, en la proporción que determinen.',
  ['A la que haya escrito la parte de mayor extensión.', 'A la institución que contrate la primera representación.', 'A la que solicite antes la inscripción de la obra.'],
  'El artículo 7 atribuye los derechos a los coautores. Para divulgar y modificar se requiere el consentimiento de todos, sin perjuicio de las reglas legales ante desacuerdos. La extensión o la primera inscripción no deciden la titularidad.');
pi('a8', 'En una obra colectiva que reúne los requisitos del artículo 8 del TRLPI, ¿a quién corresponden los derechos salvo pacto en contrario?',
  'A la persona que la edita y divulga bajo su nombre.',
  ['A cada colaborador sobre la totalidad de la obra.', 'A la persona que coordina su venta al público.', 'A la institución que conserve su primer ejemplar.'],
  'La regla del artículo 8 corresponde a una obra colectiva: iniciativa y coordinación, edición y divulgación bajo un nombre y aportaciones fundidas en una creación autónoma. No es la misma figura que una obra en colaboración.');
pi('a14', 'Un contrato pretende que una autora renuncie a que se reconozca su autoría. ¿Qué naturaleza tiene ese derecho según el TRLPI?',
  'Es un derecho moral irrenunciable e inalienable.',
  ['Es un derecho patrimonial cedido con la primera edición.', 'Es una facultad registral extinguida con la publicación.', 'Es un derecho de distribución transmisible por contrato.'],
  'El reconocimiento de autoría está en el artículo 14.3 y forma parte de derechos irrenunciables e inalienables. La cesión de explotación no permite convertir la autoría en propiedad del cesionario.');
pi('a18', 'Un archivo digitaliza una partitura protegida y guarda una copia en su servidor. ¿Qué modalidad de explotación describe esa fijación?',
  'Reproducción.', ['Distribución.', 'Transformación.', 'Comunicación pública.'],
  'Digitalizar y fijar una copia es reproducción, artículo 18. Si después se ofrece acceso en internet puede existir además comunicación pública; guardar una copia no es por sí mismo transformarla ni distribuir soportes tangibles.');
pi('a19', 'Una entidad pone a la venta ejemplares impresos de un catálogo protegido. ¿Qué derecho identifica esa puesta a disposición en soporte tangible?',
  'Distribución.', ['Transformación.', 'Comunicación pública.', 'Derecho moral de integridad.'],
  'El artículo 19 identifica la puesta a disposición del original o copias en soporte tangible mediante venta, alquiler, préstamo u otras formas. El soporte tangible permite distinguirla de ofrecer una obra en línea.');
pi('a20', 'Un teatro representa una obra protegida ante público sin entregar ejemplares a los espectadores. ¿Qué acto realiza respecto de la obra?',
  'Comunicación pública.', ['Distribución de ejemplares.', 'Transformación de la obra.', 'Préstamo de una copia.'],
  'Las representaciones escénicas son actos de comunicación pública, artículo 20.2.a. No hace falta entregar copias ni cobrar entrada para que un acceso fuera del ámbito estrictamente doméstico pueda ser público.');
pi('a21', 'Una compañía adapta una novela protegida para crear una obra teatral diferente. ¿Qué derecho debe considerar especialmente?',
  'El derecho de transformación de la obra preexistente.',
  ['El agotamiento del derecho de distribución del ejemplar adquirido.', 'La autorización registral para retirar la novela del comercio.', 'El derecho de préstamo de las copias destinadas a los intérpretes.'],
  'La adaptación es transformación, artículo 21. La obra derivada puede generar derechos de su autor, pero no elimina los del autor de la obra preexistente ni su autorización durante el plazo de protección.');
pi('a23', 'La autorización obtenida solo cubre la representación de una obra protegida. ¿Permite por sí sola grabarla y ofrecerla a la carta en internet?',
  'No; deben revisarse separadamente los derechos y modalidades autorizados.',
  ['Sí; la primera comunicación pública agota los demás derechos de explotación.', 'Sí; la licencia escénica implica la cesión de todas las modalidades digitales.', 'No; porque las obras representadas nunca pueden difundirse por internet.'],
  'El artículo 23 declara independientes los derechos de explotación. Representar, fijar una grabación y ofrecerla en línea son usos distintos; hay que comprobar titularidad, licencia y posibles límites en cada uno.');
pi('a26', 'Según la regla general del artículo 26 del TRLPI, ¿cuánto duran los derechos de explotación de una obra?',
  'La vida del autor y setenta años después de su muerte o declaración de fallecimiento.',
  ['Setenta años desde la creación de la obra con independencia de la vida del autor.', 'La vida del autor y cincuenta años después de su primera publicación comercial.', 'Cincuenta años desde la inscripción de la obra en el registro correspondiente.'],
  'Es la regla general del artículo 26. Hay reglas especiales y transitorias: no debe aplicarse automáticamente a todos los autores, obras anónimas, obras colectivas o prestaciones del Libro II.');
pi('a30', '¿Desde cuándo se computan los plazos de protección del TRLPI según su artículo 30?',
  'Desde el 1 de enero del año siguiente al hecho relevante previsto en la ley.',
  ['Desde el mismo día en que se produjo el fallecimiento o la divulgación lícita.', 'Desde el 1 de enero del año en que se produjo el fallecimiento o la divulgación.', 'Desde la primera renovación de la inscripción registral de la obra o prestación.'],
  'El artículo 30 fija el 1 de enero del año siguiente a la muerte, declaración de fallecimiento o divulgación lícita, según proceda. No es la fecha exacta del hecho ni una renovación del registro.');
pi('dtcuarta', 'Antes de dar por extinguida la explotación de una obra de una autora fallecida antes del 7 de diciembre de 1987, ¿qué regla debe comprobarse?',
  'La disposición transitoria cuarta, que remite a la duración prevista en la Ley de 1879.',
  ['La regla de setenta años desde la creación, aplicable a todas las obras anteriores.', 'La obligación de renovar el registro de la obra cada veinticinco años desde la muerte.', 'La conversión automática de esas obras en dominio público al publicarse el TRLPI.'],
  'La disposición transitoria cuarta mantiene para esos autores la duración de la Ley de 1879, habitualmente resumida como ochenta años post mortem. Por eso no basta restar setenta años a la fecha actual.');
pi('a41', '¿Qué exige el TRLPI para utilizar obras que han entrado en dominio público?',
  'Respetar la autoría y la integridad de la obra.',
  ['Obtener siempre una nueva cesión exclusiva de los herederos.', 'Suprimir el nombre del autor para no atribuirle la nueva edición.', 'Inscribir la utilización en el Registro de la Propiedad Intelectual.'],
  'El artículo 41 permite el uso de obras en dominio público respetando autoría e integridad en los términos del artículo 14.3 y 14.4. Además, una grabación o interpretación reciente puede mantener derechos propios aunque la obra subyacente sea de dominio público.');
pi('a31', 'Una empresa copia una obra para incorporarla a su actividad comercial y alega copia privada. ¿Qué impide aplicar ese límite?',
  'Que la copia privada exige uso privado de una persona física, no profesional ni empresarial.',
  ['Que la copia privada solo se admite sobre documentos manuscritos sin publicar.', 'Que toda copia privada requiere la inscripción previa de quien reproduce la obra.', 'Que el límite solo se aplica a personas jurídicas que carezcan de ánimo de lucro.'],
  'El artículo 31.2 exige simultáneamente, entre otras condiciones, persona física, uso privado no profesional ni empresarial, fuente lícita y ausencia de utilización colectiva, lucrativa o distribución mediante precio.');
pi('a32', 'Según el límite de cita del artículo 32.1 del TRLPI, ¿qué supuesto se ajusta a sus condiciones?',
  'Incluir justificadamente un fragmento divulgado para análisis con fin docente o investigador, citando fuente y autor.',
  ['Reproducir una obra completa en publicidad institucional por mencionar el nombre de quien la creó.', 'Utilizar una fotografía ajena como decoración de un cartel porque la actividad no cobra entrada.', 'Publicar un catálogo ajeno en una web por indicar la dirección de la página de la que se obtuvo.'],
  'La cita no es una licencia general por atribuir autoría: el artículo 32.1 exige obra ya divulgada, finalidad y extensión justificadas, inclusión como cita o para análisis, comentario o juicio crítico y fines docentes o de investigación, con fuente y autor.');
pi('a37', 'Un archivo público reproduce una obra exclusivamente para su conservación y sin finalidad lucrativa. ¿Qué límite debe examinar?',
  'El del artículo 37.1 para determinadas instituciones y fines de investigación o conservación.',
  ['El de copia privada, por tratarse de una reproducción hecha por una Administración.', 'El agotamiento de distribución, que permite cualquier reproducción del ejemplar adquirido.', 'El dominio público, al que pasan las obras depositadas en archivos de titularidad pública.'],
  'El artículo 37.1 contempla reproducciones sin finalidad lucrativa por las instituciones indicadas y exclusivamente para investigación o conservación. No permite deducir una autorización general de difusión abierta en internet.');
pi('a43', 'Un contrato de cesión omite el tiempo y el territorio. Según el artículo 43.2 del TRLPI, ¿qué regla supletoria se aplica?',
  'Cinco años y el país en el que se realice la cesión.',
  ['Setenta años y todos los países de la Unión Europea.', 'Diez años y el territorio en el que resida el autor.', 'Toda la vida del autor y cualquier territorio de explotación.'],
  'Si no se menciona el tiempo, la transmisión se limita a cinco años; si no se menciona el ámbito territorial, al país de la cesión. No son reglas que impidan pactar otra duración o territorio, sino soluciones a la omisión.');
pi('a45', '¿Qué forma exige el artículo 45 del TRLPI para la cesión de derechos de explotación?',
  'Formalización por escrito.', ['Inscripción constitutiva en el registro.', 'Escritura pública en todo caso.', 'Aprobación previa de un museo estatal.'],
  'Toda cesión debe formalizarse por escrito. La ley prevé consecuencias si el cesionario incumple esa exigencia tras requerimiento fehaciente; no equivale a exigir escritura pública o inscripción registral constitutiva en todos los contratos.');
pi('a56', 'Un centro compra el ejemplar original de una obra. Según la regla general del artículo 56 del TRLPI, la compra:',
  'No le atribuye por ese solo título los derechos de explotación de la obra.',
  ['Le atribuye la reproducción y transformación, pero no la distribución de la obra.', 'Le convierte en autor de las reproducciones que encargue de ese original.', 'Le transfiere los derechos morales y patrimoniales vinculados a ese soporte.'],
  'El soporte y la propiedad intelectual son planos distintos, artículos 3 y 56. Hay reglas específicas, como la exposición pública de originales de artes plásticas o fotografías en los términos del artículo 56.2; esa excepción no cede todos los derechos.');
pi('a105', '¿Qué persona encaja en la definición de artista intérprete o ejecutante del TRLPI?',
  'Quien representa, canta, lee, recita, interpreta o ejecuta de cualquier forma una obra.',
  ['Quien adquiere los derechos editoriales de una obra para publicarla.', 'Quien financia la producción de una obra sin intervenir en su ejecución.', 'Quien adquiere un ejemplar de una obra para incorporarlo a su colección.'],
  'El artículo 105 identifica al artista intérprete o ejecutante y comprende también al director de escena y de orquesta. Ser intérprete no equivale a ser autor de la composición o titular de todos los derechos sobre una grabación.');
pi('a106', 'Un festival quiere fijar en vídeo la actuación de sus intérpretes. ¿Qué dispone el artículo 106 del TRLPI sobre la fijación de sus actuaciones?',
  'Corresponde al intérprete autorizarla exclusivamente, y la autorización debe otorgarse por escrito.',
  ['La autorización del compositor sustituye a la de los intérpretes que aparecen en la grabación.', 'La compra de las entradas por el público autoriza la grabación institucional de la actuación.', 'La ausencia de venta de la grabación libera al organizador de recabar esa autorización.'],
  'El artículo 106 protege la fijación de la actuación del intérprete. La autorización del autor, el pago de una entrada o la finalidad no lucrativa no sustituyen por sí solos ese derecho. También deben comprobarse los contratos y derechos aplicables a los usos posteriores.');
pi('a114', '¿Qué define el artículo 114 del TRLPI como fonograma?',
  'La fijación exclusivamente sonora de la ejecución de una obra o de otros sonidos.',
  ['La fijación audiovisual de una representación teatral o musical.', 'La partitura que representa gráficamente una composición musical.', 'El soporte de una obra plástica reproducida en un catálogo digital.'],
  'El fonograma es una fijación exclusivamente sonora. Una partitura es la expresión escrita de la composición, y una grabación audiovisual tiene otro régimen; composición, interpretación y fonograma pueden generar derechos distintos.');
pi('a120', 'Según el artículo 120 del TRLPI, una grabación audiovisual puede existir:',
  'Con independencia de que la fijación de imágenes sea una creación calificable como obra audiovisual.',
  ['Solo cuando el director registre el guion como una obra cinematográfica.', 'Solo cuando las imágenes se acompañen de una composición musical original.', 'Únicamente si la fijación se comercializa y se proyecta en una sala de cine.'],
  'El artículo 120 contempla fijaciones de un plano o secuencia de imágenes, con o sin sonido, sean o no creaciones calificables como obras audiovisuales. No toda grabación requiere un guion registrado, música o exhibición comercial para generar derechos sobre la grabación.');
pi('a147', '¿Qué caracteriza a las entidades de gestión colectiva del artículo 147 del TRLPI?',
  'Gestionan derechos confiados por sus titulares, no tienen ánimo de lucro y requieren autorización en los casos previstos.',
  ['Adquieren la autoría de las obras que administran y deciden su entrada en dominio público.', 'Sustituyen el registro de obras y conceden de forma constitutiva la propiedad intelectual.', 'Gestionan todos los derechos de cualquier obra sin necesidad de acreditar representación.'],
  'Las entidades gestionan derechos, no crean la autoría ni representan automáticamente todo el repertorio. El artículo 147 regula su autorización y carácter no lucrativo; no debe confundirse esta figura con los operadores de gestión independientes.');
pi('a157', '¿Qué debe especificar el consentimiento del titular en el contrato de gestión del artículo 157 del TRLPI?',
  'Por escrito, los derechos, categorías, obras o prestaciones y los territorios elegidos.',
  ['La cesión obligatoria de toda su producción futura en cualquier territorio.', 'La atribución de la autoría de las obras a la entidad durante el contrato.', 'La renuncia a los derechos morales como requisito para gestionar la explotación.'],
  'La gestión se encomienda de forma explícita y por escrito para los derechos, categorías, tipos de obras o prestaciones y territorios elegidos. El contrato no puede imponer la gestión de todas las modalidades ni de toda la obra o producción futura.');
pi('a158', 'Según el artículo 158.1 del TRLPI, ¿cuál es la duración máxima del contrato de gestión y cómo puede renovarse?',
  'Tres años, renovables por periodos de un año.', ['Cinco años, renovables por periodos de cinco.', 'Dos años, renovables por periodos de dos.', 'Diez años, renovables por periodos de un año.'],
  'El artículo 158.1 establece un máximo de tres años con renovaciones anuales. No debe confundirse con los cinco años que el artículo 43 suple cuando una cesión de explotación omite su duración.');
pi('a164', '¿Qué prevé el artículo 164.2 del TRLPI para las tarifas generales de las entidades de gestión?',
  'Reducciones para las entidades culturales que carezcan de finalidad lucrativa.',
  ['Exención automática para cualquier espectáculo celebrado por una Administración.', 'Gratuidad para las actividades con entrada libre con independencia del organizador.', 'Un importe idéntico para todo uso de repertorio sin atender a su modalidad.'],
  'La ley prevé reducciones, no una exención general. La naturaleza pública, cultural o de entrada gratuita no equivale a poder utilizar sin revisar derechos un repertorio protegido.');
pi('a163', 'Una entidad cultural solicita una licencia de repertorio a una entidad de gestión. Según el artículo 163.1, esta debe:',
  'Negociar y contratar autorizaciones no exclusivas bajo remuneración, salvo motivo justificado, de buena fe y con transparencia.',
  ['Transmitir la titularidad del repertorio mediante una licencia exclusiva de duración indefinida.', 'Autorizar todo el repertorio mundial sin comprobar qué derechos tiene confiados a su gestión.', 'Exigir la cesión de los derechos de las obras nuevas creadas por la entidad cultural solicitante.'],
  'El artículo 163.1 se refiere a autorizaciones no exclusivas de derechos gestionados, con remuneración y principios de buena fe y transparencia. Una licencia no implica adquirir la autoría ni garantiza la representación de todos los repertorios.');
pi('a20', 'Un centro cultural ofrece una grabación protegida a la carta en su web. El público puede verla donde y cuando elija. ¿Qué modalidad describe el TRLPI?',
  'Puesta a disposición del público como acto de comunicación pública.',
  ['Distribución de soportes tangibles por el mero acceso desde un dispositivo.', 'Copia privada de la institución por no haber una emisión a hora fija.', 'Préstamo de la obra porque cada usuario elige cuándo desea consultarla.'],
  'El artículo 20.2.i incluye el acceso desde el lugar y momento elegidos por cada persona como puesta a disposición. Que sea gratuito, a demanda o institucional no lo convierte en copia privada o préstamo de un soporte tangible.');
pi('a5', 'Un centro usa IA para elaborar materiales de una campaña cultural. ¿Qué enfoque es coherente con la autoría del artículo 5 y evita dar por supuesta la disponibilidad de los materiales?',
  'Examinar la aportación humana y los derechos de los materiales utilizados antes de atribuir autoría o autorizar usos.',
  ['Atribuir la autoría al sistema informático y dar por libres las imágenes que produzca.', 'Atribuir todos los derechos al centro por haber financiado el acceso al servicio.', 'Prescindir de la revisión jurídica si el sistema se utilizó para una campaña pública.'],
  'El artículo 5 define al autor como persona natural; la protección de una creación requiere valorar su originalidad y aportación humana. Usar una herramienta de IA no equivale a tener licencia de cualquier obra incorporada ni convierte automáticamente al sistema en autor. La regulación completa de IA no se agota en este artículo.');

const known = new Set(existing.map(q => q.id));
const fresh = additions.filter(q => !known.has(q.id));
for (const q of additions) {
  const law = await readFile(new URL(`data/laws/${q.source.lawId}.html`, root), 'utf8');
  if (!law.includes(`id="${q.source.anchorId}"`)) throw Error(`Ancla inexistente: ${q.source.anchorId}`);
}
await writeFile(file, JSON.stringify([...existing, ...fresh], null, 2) + '\n');
console.log(JSON.stringify({ added: fresh.length, patrimonio: additions.filter(q => q.topicId === 'especifico-11').length, propiedadIntelectual: additions.filter(q => q.topicId === 'especifico-28').length, existingPreserved: existing.length, file: fileURLToPath(file) }));
