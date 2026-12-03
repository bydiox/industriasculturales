// Revisión editorial individual. No modifica datos de usuario ni identificadores de respuesta.
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const root = new URL('../', import.meta.url);
const path = new URL('data/questions.json', root);
const questions = JSON.parse(await readFile(path, 'utf8'));
const byId = new Map(questions.map(q => [q.id, q]));
const revisions = new Map();
const norm = text => text.replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const lawHtml = new Map();
const sha = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
function revise(id, group, prompt, correct, wrong, explanation, evidence, difficulty = 'intermedia') {
  if (revisions.has(id)) throw Error(`Revisión repetida: ${id}`);
  const q = byId.get(id);
  if (!q?.source?.lawId || q.origin?.type === 'official_exam') throw Error(`No es pregunta legal editable: ${id}`);
  if (wrong.length !== 3) throw Error(`Tres distractores requeridos: ${id}`);
  revisions.set(id, { group, prompt, correct, wrong, explanation, evidence, difficulty });
}
const pci = (n, ...args) => revise(`m3-pci-20261203-${String(n).padStart(2, '0')}`, ...args);
const pi = (n, ...args) => revise(`m3-pi-20261203-${String(n).padStart(2, '0')}`, ...args);
const extra = (n, ...args) => revise(`m3-pi-ampliacion-20261203-${String(n).padStart(2, '0')}`, ...args);

revise('m3-corpus-016', 'derechos', 'Una autora cede la reproducción de su obra. ¿Cuál de estas facultades sigue teniendo naturaleza moral conforme al artículo 14 del TRLPI?',
  'Exigir el reconocimiento de su condición de autora de la obra.',
  ['Autorizar la distribución de nuevos ejemplares impresos de la obra.', 'Autorizar la traducción de la obra para editarla en otra lengua.', 'Autorizar la puesta a disposición de la obra en una plataforma.'],
  'El reconocimiento de autoría es un derecho moral irrenunciable e inalienable. Distribución, traducción y acceso a la carta pertenecen al ámbito de explotación; ceder reproducción no transforma esas facultades en derechos morales.', 'Exigir el reconocimiento de su condición de autor');
revise('m3-corpus-017', 'derechos', '¿Qué serie recoge las cuatro modalidades de explotación destacadas expresamente en el artículo 17 del TRLPI?',
  'Reproducción, distribución, comunicación pública y transformación.',
  ['Reproducción, divulgación, comunicación pública y transformación.', 'Reproducción, distribución, reconocimiento de autoría y transformación.', 'Reproducción, distribución, comunicación pública e integridad.'],
  'La serie legal reúne reproducción, distribución, comunicación pública y transformación. Decidir la divulgación, exigir reconocimiento e integridad son derechos morales del artículo 14, aunque puedan intervenir en un mismo proyecto.', 'reproducción, distribución, comunicación pública y transformación');
revise('m3-corpus-018', 'derechos', 'Un proceso técnico fija temporalmente parte de una obra y permite obtener copias. Según el artículo 18 del TRLPI, la provisionalidad de esa fijación:',
  'No impide que el acto encaje en la definición de reproducción.',
  ['Impide considerarla reproducción mientras no se conserve una copia permanente.', 'La convierte en distribución cuando permite obtener una copia posterior.', 'La convierte en transformación aunque no origine una obra diferente.'],
  'La definición comprende fijaciones directas o indirectas, provisionales o permanentes, de toda o parte de la obra. Que el acto sea reproducción no resuelve por sí solo si existe autorización o un límite aplicable.', 'provisional o permanente');
revise('m3-corpus-019', 'derechos', 'Conforme al artículo 19.2 del TRLPI, la primera venta consentida de un ejemplar en la Unión Europea agota la distribución:',
  'Para las ventas y transmisiones sucesivas de ese ejemplar en dicho ámbito territorial.',
  ['Para las ventas, alquileres y préstamos posteriores de cualquier ejemplar de la obra.', 'Para las ventas de ese ejemplar y la fabricación de nuevas copias en dicho ámbito.', 'Para las ventas posteriores de ese ejemplar en cualquier ámbito territorial.'],
  'El agotamiento se limita a ventas y transmisiones de propiedad sucesivas en la Unión Europea. No es autorización para reproducir, no se extiende por esa regla a alquiler y préstamo y no tiene alcance territorial mundial.', 'sólo para las ventas y transmisiones de propiedad sucesivas', 'alta');
revise('m3-corpus-020', 'concepto', '¿Qué relación establece el artículo primero de la Ley 16/1985 entre Patrimonio Histórico Español y patrimonio cultural inmaterial?',
  'Incluye los bienes inmateriales conforme a lo establecido en su legislación especial.',
  ['Incluye los bienes inmateriales después de su declaración individual como inmueble.', 'Incluye los bienes inmateriales cuando se incorporan a una colección museística estatal.', 'Incluye los bienes inmateriales si cuentan con inscripción previa en una lista internacional.'],
  'El artículo primero incorpora al Patrimonio Histórico Español los bienes del patrimonio cultural inmaterial conforme a su legislación especial. No condiciona esa inclusión a convertirlos en inmuebles, musealizarlos o contar con reconocimiento internacional.', 'de conformidad con lo que establezca su legislación especial');
revise('m3-corpus-021', 'principios', 'Según el artículo 3.d de la Ley 10/2015, la participación en la salvaguardia tiene por objeto:',
  'Respetar, mantener e impulsar el protagonismo de grupos y comunidades en recreación, transmisión y difusión.',
  ['Garantizar la consulta de grupos y comunidades en la documentación, reservando su recreación a especialistas.', 'Garantizar el protagonismo de grupos y comunidades en la difusión, reservando la transmisión a la Administración.', 'Respetar la intervención de grupos y comunidades en el inventario, reservando la recreación a instituciones museísticas.'],
  'La participación no queda limitada a una consulta documental o a la difusión. La ley conecta el protagonismo de grupos, comunidades, organizaciones y asociaciones con recreación, transmisión y difusión del patrimonio vivo.', 'recreación, transmisión y difusión');
revise('m3-corpus-022', 'proteccion', 'Una medida protege un espacio vinculado a una práctica inmaterial. Conforme al artículo 4.2 de la Ley 10/2015, si se pretende limitar facultades de su propietario:',
  'Deben seguirse los procedimientos de la legislación patrimonial estatal y autonómica correspondiente.',
  ['Basta incorporar la limitación a la ficha descriptiva del inventario de patrimonio inmaterial.', 'Basta acreditar la vinculación del espacio con una manifestación objeto de salvaguardia.', 'Debe sustituirse la medida urbanística por un acuerdo informal con la comunidad portadora.'],
  'La vinculación patrimonial no impone automáticamente restricciones al propietario. Para introducirlas deben seguirse, en su caso, los procedimientos de la Ley 16/1985 y de la legislación autonómica; no basta una ficha o la propia medida de salvaguardia.', 'Para que puedan darse tales limitaciones', 'alta');
revise('m3-pool-024', 'proteccion', 'Conforme al artículo noveno.2 de la Ley 16/1985, transcurridos tres meses desde la solicitud del informe consultivo sin que se haya emitido:',
  'Se entiende favorable el dictamen requerido para la declaración de interés cultural.',
  ['Se entiende desfavorable el dictamen requerido para la declaración de interés cultural.', 'Se entiende caducado el expediente iniciado para la declaración de interés cultural.', 'Se entiende acordada la declaración de interés cultural sin completar el expediente.'],
  'El efecto se refiere al informe, que se entiende favorable, no a la aprobación del expediente completo. No debe confundirse este plazo de tres meses con los plazos del procedimiento de patrimonio inmaterial de la Ley 10/2015.', 'Transcurridos tres meses', 'alta');
revise('m3-pool-025', 'principios', 'Una manifestación tradicional incorpora actuaciones que vulneran la igualdad de género. ¿Qué dispone el artículo 3.b de la Ley 10/2015?',
  'El carácter tradicional no ampara esas actuaciones, aunque la manifestación tenga reconocimiento patrimonial.',
  ['El carácter tradicional permite mantenerlas mientras se tramita una revisión del reconocimiento patrimonial.', 'La comunidad portadora puede mantenerlas si las acepta mediante un acuerdo de participación.', 'La Administración puede mantenerlas cuando motive su relevancia para la autenticidad de la manifestación.'],
  'El artículo 3.b no establece excepciones por antigüedad, acuerdo comunitario o autenticidad. Deben respetarse igualdad y no discriminación; salvaguardar la manifestación no legitima actuaciones contrarias a la igualdad de género.', 'en ningún caso amparará');
revise('m3-pool-028', 'derechos', 'Una autora quiere acceder al ejemplar único de su obra para ejercer un derecho propio. Según el artículo 14.7 del TRLPI:',
  'El acceso debe causar las menores incomodidades y no permite exigir desplazar la obra.',
  ['El acceso permite exigir trasladar la obra si la autora asume el coste del transporte.', 'El acceso depende de que el poseedor haya adquirido también los derechos de explotación.', 'El acceso solo puede exigirse cuando el ejemplar se encuentre en una institución pública.'],
  'El derecho moral de acceso no equivale a recuperar la posesión ni a exigir el traslado del ejemplar. Se ejerce en el lugar y forma menos incómodos para el poseedor, indemnizando en su caso los daños que se le causen.', 'no permitirá exigir el desplazamiento de la obra', 'alta');
revise('m3-pool-029', 'derechos', 'Según el artículo 17 del TRLPI, la regla sobre los actos de explotación de una obra protegida es que:',
  'Requieren autorización del autor, salvo los casos previstos en la propia ley.',
  ['Requieren autorización del autor cuando se comercialicen ejemplares con finalidad lucrativa.', 'Requieren autorización del autor hasta que se divulgue lícitamente la obra por primera vez.', 'Requieren autorización del autor cuando el uso exceda de un ámbito cultural o educativo.'],
  'La reserva de explotación no depende de cobrar, de que la obra sea inédita o de que el uso sea comercial. Los límites legales deben comprobarse en cada supuesto; finalidad cultural o educativa no equivale a exención general.', 'no podrán ser realizadas sin su autorización');

pci(1, 'concepto', 'Para aplicar la definición del artículo 2 de la Ley 10/2015, ¿qué condición debe acompañar a usos, representaciones, expresiones, conocimientos y técnicas?',
  'Que comunidades, grupos y en algunos casos individuos los reconozcan como parte de su patrimonio cultural.',
  ['Que la Administración los haya reconocido mediante declaración individual como manifestación representativa.', 'Que su transmisión se haya mantenido sin modificaciones desde la primera documentación disponible.', 'Que las comunidades hayan acreditado documentalmente una antigüedad mínima común para todas las manifestaciones.'],
  'La definición legal se apoya en el reconocimiento de comunidades, grupos y en algunos casos individuos. Declaración, antigüedad mínima uniforme e inmutabilidad no son condiciones añadidas por ese artículo.', 'reconozcan como parte integrante de su patrimonio cultural');
pci(2, 'concepto', 'Según el artículo 2 de la Ley 10/2015, el reconocimiento de una manifestación como parte del patrimonio cultural corresponde, en la propia definición, a:',
  'Comunidades, grupos y, en algunos casos, individuos.',
  ['Comunidades y grupos, mediante reconocimiento administrativo previo.', 'Comunidades y grupos, excluyendo el reconocimiento individual.', 'Comunidades, grupos e instituciones, previa inscripción internacional.'],
  'La inclusión de individuos en algunos casos forma parte de la definición. El precepto no exige un reconocimiento administrativo o una inscripción internacional previos para formular el concepto de bien inmaterial.', 'y en algunos casos los individuos');
pci(3, 'concepto', 'La enumeración del artículo 2 de la Ley 10/2015 menciona expresamente conocimientos y usos relacionados con:',
  'La naturaleza y el universo.',
  ['La naturaleza y el paisaje urbano.', 'El territorio y el patrimonio documental.', 'El universo y la propiedad industrial.'],
  'La categoría legal es «conocimientos y usos relacionados con la naturaleza y el universo». No debe mezclarse con otras categorías de protección o con los aprovechamientos de paisajes naturales, que se enumeran separadamente.', 'conocimientos y usos relacionados con la naturaleza y el universo');
pci(4, 'concepto', 'Una elaboración culinaria transmitida por una comunidad encaja en el artículo 2.f de la Ley 10/2015. ¿Cuál es la formulación de esa categoría?',
  'Gastronomía, elaboraciones culinarias y alimentación.',
  ['Gastronomía, oficios alimentarios y restauración.', 'Gastronomía, producción agraria y distribución alimentaria.', 'Gastronomía, recetas escritas y hostelería tradicional.'],
  'La categoría enumera gastronomía, elaboraciones culinarias y alimentación. El reconocimiento comunitario sigue siendo relevante: no basta que un producto se comercialice o que el establecimiento sea antiguo.', 'gastronomía, elaboraciones culinarias y alimentación');
pci(5, 'concepto', '¿Cómo incorpora la Ley 10/2015 la toponimia tradicional a la enumeración de su artículo 2?',
  'Dentro de tradiciones y expresiones orales, como instrumento de denominación geográfica de los territorios.',
  ['Dentro de conocimientos sobre la naturaleza, como instrumento de delimitación administrativa de los territorios.', 'Dentro de aprovechamientos del paisaje, como instrumento de protección urbanística de los territorios.', 'Dentro de formas de organización colectiva, como instrumento de representación política de los territorios.'],
  'La toponimia tradicional aparece en la letra a, junto a tradiciones y expresiones orales. Su función indicada es concretar la denominación geográfica, no otorgar por sí misma una delimitación administrativa o protección urbanística.', 'toponimia tradicional como instrumento');
pci(6, 'concepto', '¿Qué combinación reproduce dos categorías distintas enumeradas en el artículo 2 de la Ley 10/2015?',
  'Artes del espectáculo; manifestaciones sonoras, música y danza tradicional.',
  ['Artes del espectáculo; creaciones musicales y audiovisuales de titularidad pública.', 'Artes del espectáculo tradicional; manifestaciones sonoras inscritas en inventarios estatales.', 'Artes escénicas profesionales; música y danza declaradas patrimonio mundial.'],
  'La ley enumera artes del espectáculo y, separadamente, manifestaciones sonoras, música y danza tradicional. No añade a esas categorías una exigencia de titularidad pública, profesionalidad o declaración internacional.', 'manifestaciones sonoras, música y danza tradicional');
pci(7, 'principios', 'Una comunidad recrea una celebración y cambia algunos elementos con el tiempo. ¿Cómo trata ese cambio el artículo 3.g de la Ley 10/2015?',
  'Como parte del dinamismo de un patrimonio vivo protagonizado por individuos, grupos y comunidades.',
  ['Como una alteración que requiere fijar previamente una versión histórica de referencia obligatoria.', 'Como una nueva manifestación que pierde su continuidad hasta obtener otro reconocimiento administrativo.', 'Como una modificación admisible si se separa de la práctica y se limita a una recreación museográfica.'],
  'La ley reconoce prácticas en continuo cambio, recreadas y experimentadas en el presente. No exige congelar una versión ni considera que toda evolución comunitaria interrumpa la continuidad patrimonial.', 'patrimonio vivo, recreado y experimentado');
pci(8, 'principios', 'Una campaña turística propone alterar una fiesta contra el criterio de sus portadores. ¿Qué exige el artículo 3.h de la Ley 10/2015?',
  'Compatibilizar el disfrute público con sus características esenciales y su desarrollo propio.',
  ['Priorizar el disfrute público cuando se garantice una compensación económica a sus portadores.', 'Priorizar el aumento de visitantes cuando se mantengan los elementos materiales de la fiesta.', 'Compatibilizar la promoción turística con una versión fijada por el equipo de difusión institucional.'],
  'La sostenibilidad impide que el turismo vulnere las características esenciales y el desarrollo propio de la manifestación. Una compensación o conservar objetos no sustituye el respeto a la práctica y a sus protagonistas.', 'Las actividades turísticas nunca deberán vulnerar');
pci(9, 'proteccion', 'Se protegen instrumentos y espacios intrínsecamente asociados a una práctica. Según el artículo 4.1 de la Ley 10/2015, esa protección debe permitir:',
  'Su mantenimiento, evolución y uso habitual.',
  ['Su mantenimiento, inmovilización y exhibición permanente.', 'Su conservación, desafectación y uso exclusivamente investigador.', 'Su restauración, musealización y sustitución en la práctica.'],
  'La protección del soporte material debe ser compatible con mantenimiento, evolución y uso habitual. La ley no ordena separar necesariamente el instrumento de la práctica viva ni convertirlo en una pieza sin uso.', 'mantenimiento, evolución y uso habitual');
pci(10, 'proteccion', '¿Qué criterio limita la defensa frente a exportación de soportes materiales asociados según el artículo 5.3 de la Ley 10/2015?',
  'Que la salida impida o desnaturalice la práctica normal o sus valores para la comunidad de origen.',
  ['Que la salida reduzca la frecuencia de exhibición del soporte en instituciones de la comunidad de origen.', 'Que la salida afecte a un soporte asociado aunque su sustitución mantenga íntegramente la práctica cultural.', 'Que la salida se produzca sin una declaración internacional previa del valor cultural de la manifestación.'],
  'El criterio específico conecta la salida con impedir o desnaturalizar el desenvolvimiento normal o los valores para la comunidad. No equivale a prohibir cualquier salida ni se condiciona a una declaración internacional.', 'impida o desnaturalice el desenvolvimiento normal');
pci(11, 'proteccion', 'Conforme al artículo 6.2 de la Ley 10/2015, la transmisión de conocimientos, oficios y técnicas en peligro se promueve:',
  'Apoyando y coordinando iniciativas públicas y privadas, con medidas de fomento e incentivos aplicables.',
  ['Sustituyendo iniciativas privadas por programas públicos, con incentivos reservados a instituciones estatales.', 'Apoyando iniciativas públicas y privadas, una vez declarada la manifestación por el Estado mediante real decreto.', 'Coordinando iniciativas de documentación, reservando los incentivos a actividades de difusión internacional.'],
  'La ley contempla iniciativas públicas y privadas para la transmisión a nuevas generaciones, junto con fomento e incentivos fiscales aplicables conforme a la legislación. No exige previamente una declaración estatal de cada manifestación.', 'apoyando y coordinando iniciativas públicas y privadas');
pci(12, 'proteccion', '¿Qué prevé el artículo 7.1 de la Ley 10/2015 respecto al patrimonio cultural inmaterial en la educación?',
  'Procurar su conocimiento y respeto en las enseñanzas y en la formación permanente del profesorado de educación básica.',
  ['Procurar su conocimiento en las enseñanzas universitarias y reservar la formación permanente al personal de museos.', 'Procurar su conocimiento en enseñanzas artísticas y condicionar la formación docente a una declaración estatal previa.', 'Procurar su respeto en las enseñanzas y limitar la formación permanente al profesorado de enseñanzas superiores.'],
  'Se refiere a las enseñanzas respectivas de las administraciones educativas y universidades y a la formación permanente del profesorado de educación básica. No lo restringe a museos o a enseñanza superior.', 'formación permanente del profesorado de la educación básica');
pci(13, 'principios', 'Según el artículo 9 de la Ley 10/2015, las medidas de acceso público a las manifestaciones inmateriales deben:',
  'Respetar la esencia del bien, los derechos de terceros y los usos consuetudinarios.',
  ['Respetar la esencia del bien, subordinando los derechos de terceros al interés de difusión.', 'Respetar los derechos de terceros, sustituyendo los usos consuetudinarios por reglas uniformes.', 'Respetar los usos consuetudinarios, aunque la difusión modifique las características esenciales del bien.'],
  'Los requisitos operan conjuntamente: acceso público no significa prevalencia automática sobre derechos o costumbres de acceso. La difusión debe ser compatible con la esencia y las características del bien.', 'ni los derechos de terceros');
pci(14, 'instrumentos', 'Conforme al artículo 12 de la Ley 10/2015, la singular protección estatal de una Manifestación Representativa se otorga:',
  'Por real decreto, sin impedir declaraciones autonómicas sobre sus especificidades.',
  ['Por orden ministerial, sin impedir declaraciones autonómicas sobre sus especificidades.', 'Por real decreto, sustituyendo las declaraciones autonómicas sobre la misma manifestación.', 'Por acuerdo del Consejo del Patrimonio Histórico, sustituyendo las declaraciones autonómicas.'],
  'El artículo 12.2 prevé real decreto. El apartado 3 permite acciones autonómicas para resaltar especificidades y prevé acuerdos de colaboración; no hay una sustitución automática de esas declaraciones.', 'Por Real Decreto podrá otorgarse');
pci(15, 'instrumentos', 'En el procedimiento del artículo 12.4 de la Ley 10/2015, ¿qué combinación de inicio, plazo máximo y silencio es correcta?',
  'Inicio de oficio; doce meses para resolver y notificar; silencio desestimatorio.',
  ['Inicio a solicitud del portador; doce meses para resolver y notificar; silencio estimatorio.', 'Inicio de oficio; seis meses para resolver y notificar; silencio desestimatorio.', 'Inicio a solicitud del portador; seis meses para resolver y notificar; silencio estimatorio.'],
  'El inicio es de oficio, aunque pueda responder a peticiones motivadas. El plazo para resolver y notificar es doce meses y el silencio tiene efectos desestimatorios. Una petición no convierte el procedimiento en uno iniciado a solicitud.', 'El procedimiento se iniciará de oficio', 'alta');
pci(16, 'instrumentos', '¿Qué combinación se ajusta al artículo 13.4 de la Ley 10/2015 para el Plan Nacional de Salvaguardia?',
  'Diez años de vigencia y revisión transcurridos los cinco primeros.',
  ['Diez años de vigencia y revisión transcurridos los dos primeros.', 'Cinco años de vigencia y revisión transcurridos los dos primeros.', 'Cinco años de vigencia y revisión transcurridos los tres primeros.'],
  'La regla legal es diez años, con revisión a los cinco. Es un plazo del Plan, no del procedimiento de declaración; la disposición transitoria única regula la aplicación temporal del artículo 13.', 'diez años');
pci(17, 'instrumentos', 'Según el artículo 14.3 de la Ley 10/2015, el Inventario General debe incluir los bienes inmateriales:',
  'Con máxima protección autonómica y los protegidos por el Estado como Manifestación Representativa.',
  ['Con cualquier protección autonómica y los protegidos por el Estado como Manifestación Representativa.', 'Con máxima protección autonómica, una vez ratificados mediante una declaración estatal individual.', 'Protegidos por el Estado como Manifestación Representativa, excluyendo las declaraciones autonómicas.'],
  'El Inventario integra bienes con el máximo grado de protección autonómica y las Manifestaciones Representativas protegidas por el Estado. No exige duplicar cada declaración autonómica mediante ratificación estatal ni se limita al nivel estatal.', 'máximo grado de protección');
pci(18, 'instrumentos', 'Según el artículo 11.4 de la Ley 10/2015, ¿cómo se distribuyen difusión internacional y propuestas de inclusión ante la UNESCO?',
  'Estado y comunidades difunden en sus competencias; el Estado eleva las propuestas ante la UNESCO.',
  ['Estado y comunidades difunden en sus competencias; cada comunidad eleva directamente sus propuestas ante la UNESCO.', 'El Estado asume la difusión internacional; las comunidades elevan las propuestas ante la UNESCO por delegación municipal.', 'Las comunidades asumen la difusión internacional; el Consejo del Patrimonio Histórico eleva las propuestas ante la UNESCO.'],
  'La difusión internacional corresponde a Estado y comunidades en sus competencias. Elevar las propuestas ante la UNESCO se atribuye específicamente a la Administración General del Estado, sin confundir cooperación y representación internacional.', 'corresponde a la Administración General del Estado elevar a la UNESCO', 'alta');

pi(1, 'autoria', 'Una autora crea una obra original, la deposita en un archivo y posteriormente la registra. Según el artículo 1 del TRLPI, la propiedad intelectual le corresponde desde:',
  'La creación de la obra.',
  ['El depósito de la obra.', 'La divulgación de la obra.', 'La inscripción de la obra.'],
  'El hecho generador es la creación. Depósito, divulgación e inscripción son hechos distintos y no desplazan ese nacimiento; la inscripción puede tener utilidad probatoria, pero no es constitutiva.', 'por el solo hecho de su creación');
pi(2, 'autoria', 'Un teatro financia y coordina un texto escrito por una dramaturga que lo firma. ¿Quién es autora conforme a la regla del artículo 5.1 del TRLPI?',
  'La dramaturga que crea el texto, aunque el teatro pueda adquirir derechos.',
  ['El teatro que financia el texto, aunque la dramaturga figure en los créditos.', 'La dirección que coordina el texto, aunque otra persona materialice la escritura.', 'El titular que registra el texto, aunque lo haya creado una persona diferente.'],
  'La autoría corresponde a la persona natural que crea. Financiación, coordinación o adquisición de derechos no bastan por sí mismas para atribuir autoría; la pregunta no presupone una obra colectiva del artículo 8.', 'persona natural que crea');
pi(3, 'autoria', 'Para la protección del artículo 10.1 del TRLPI, ¿qué combinación caracteriza a las creaciones literarias, artísticas o científicas?',
  'Originalidad y expresión por cualquier medio o soporte, tangible o intangible.',
  ['Novedad objetiva y fijación permanente en un soporte material susceptible de depósito.', 'Originalidad y comunicación previa al público por un medio susceptible de comercialización.', 'Singularidad artística y reconocimiento de su valor por una institución cultural competente.'],
  'El precepto exige creaciones originales expresadas por cualquier medio o soporte. No impone depósito material, primera comercialización o validación artística institucional; tampoco equipara originalidad con una exigencia de novedad propia de otros regímenes.', 'creaciones originales');
pi(4, 'autoria', '¿Qué elemento está excluido por el artículo 13 del TRLPI, frente a los otros materiales originales de una publicación jurídica?',
  'La traducción oficial de una disposición legal.',
  ['La traducción no oficial de un comentario doctrinal.', 'La introducción original de una edición anotada.', 'La selección original de comentarios de distintos autores.'],
  'El artículo 13 excluye disposiciones legales y sus traducciones oficiales, entre otros textos públicos. La exclusión no se comunica automáticamente a una introducción original, un comentario o la selección original que los acompañe.', 'traducciones oficiales');
pi(5, 'autoria', 'Dos autoras realizan una obra en colaboración. Para divulgarla y modificarla, el artículo 7.2 del TRLPI requiere:',
  'Consentimiento de todas; si no hay acuerdo, resuelve el juez.',
  ['Consentimiento de la mayoría; si no hay acuerdo, decide la editora.', 'Consentimiento de la coordinadora; si no hay acuerdo, se suspende la titularidad.', 'Consentimiento proporcional a las aportaciones; si empatan, decide la primera firmante.'],
  'El resultado unitario no elimina el consentimiento de las coautoras para divulgación y modificación. En defecto de acuerdo resuelve el juez; la ley no atribuye la decisión al editor ni aplica sin más una mayoría por extensión de las aportaciones.', 'consentimiento de todos los coautores', 'alta');
pi(6, 'autoria', 'Una obra reúne los requisitos de obra colectiva del artículo 8 del TRLPI. Salvo pacto contrario, ¿qué dato determina a quién corresponden los derechos?',
  'Quién la edita y divulga bajo su nombre.',
  ['Quién aporta la contribución de mayor extensión.', 'Quién registra primero las aportaciones reunidas.', 'Quién adquiere el primer ejemplar de la edición.'],
  'La atribución legal se refiere a quien edita y divulga bajo su nombre una obra que cumple los requisitos de iniciativa, coordinación y fusión de aportaciones. No se aplica por el mero número de participantes ni depende de registrar primero.', 'la edite y divulgue bajo su nombre');
pi(7, 'derechos', 'Un contrato transmite explotación y añade una renuncia al reconocimiento de autoría. Según el artículo 14 del TRLPI, esa renuncia afecta a un derecho:',
  'Irrenunciable e inalienable, distinto de la explotación cedida.',
  ['Renunciable pero inalienable, mientras se mantenga la firma de la obra.', 'Irrenunciable pero transmisible, junto con la reproducción de la obra.', 'Renunciable y transmisible, si la cesión contiene remuneración proporcional.'],
  'La ley califica los derechos morales como irrenunciables e inalienables. El consentimiento a una cesión patrimonial no convierte el reconocimiento de autoría en una facultad que pueda renunciarse o transmitirse por esa cláusula.', 'irrenunciables e inalienables');
pi(8, 'derechos', 'Un archivo digitaliza una partitura y fija una copia en su servidor, sin ofrecerla aún al público. ¿Qué acto describe directamente el artículo 18 del TRLPI?',
  'Reproducción mediante fijación de la obra.',
  ['Distribución mediante entrega de ejemplares al público.', 'Comunicación mediante acceso de una pluralidad de personas.', 'Transformación mediante creación de una obra diferente.'],
  'La fijación digital es reproducción. Distribución exige puesta a disposición en soporte tangible; comunicación requiere el acceso público correspondiente; transformar exige una modificación de la que derive otra obra. La licitud de la copia necesita una comprobación separada.', 'la fijación directa o indirecta');
pi(9, 'derechos', '¿Qué supuesto encaja específicamente en distribución del artículo 19.1 del TRLPI, y no en puesta a disposición en línea?',
  'Venta al público de ejemplares impresos de un catálogo.',
  ['Acceso público a un catálogo digital desde una plataforma.', 'Emisión al público de imágenes de un catálogo por televisión.', 'Consulta pública de un catálogo alojado en una página web.'],
  'El elemento diferenciador es el soporte tangible de originales o copias. Acceder a un archivo en línea no es por ese solo hecho la distribución de ejemplares físicos que define el artículo 19.', 'en un soporte tangible');
pi(10, 'derechos', 'Según el artículo 20.1 del TRLPI, la comunicación pública permite a una pluralidad de personas acceder a la obra:',
  'Sin distribución previa de ejemplares a cada una de ellas.',
  ['Después de entregar un ejemplar de la obra a cada una de ellas.', 'Solo mediante transmisión simultánea a distintos lugares.', 'Solo mediante una representación en presencia de su autor.'],
  'No requiere entregar previamente un ejemplar a cada persona. La comunicación pública abarca modalidades presenciales y a distancia: simultaneidad o presencia del autor no son condiciones generales de su definición.', 'sin previa distribución de ejemplares');
pi(11, 'derechos', 'Una autora adapta una novela protegida y obtiene una obra diferente. Según el artículo 21.2 del TRLPI:',
  'Tiene derechos sobre la adaptación, sin eliminar los del autor de la novela sobre su explotación.',
  ['Tiene derechos sobre la adaptación, que sustituyen los de la novela para las explotaciones posteriores.', 'Comparte por ese hecho la autoría de la novela, aunque no haya intervenido en su creación.', 'Carece de derechos sobre la adaptación mientras no expire la protección de la novela original.'],
  'La transformación puede generar derechos para su autora y conservar la necesidad de autorización sobre la obra preexistente durante su protección. Ni absorbe los derechos anteriores ni impide toda protección de la nueva aportación.', 'sin perjuicio del derecho del autor de la obra preexistente', 'alta');
pi(12, 'derechos', 'Una licencia solo autoriza la representación presencial de una obra. Conforme a los artículos 23 y 43 del TRLPI, ¿qué conclusión procede sobre su grabación y acceso a la carta?',
  'La licencia de representación no autoriza por sí misma esas otras modalidades de explotación.',
  ['La licencia de representación incluye esas modalidades si mantienen la misma finalidad cultural.', 'La licencia de representación incluye la grabación, pero excluye únicamente su venta en soportes.', 'La licencia de representación incluye el vídeo a la carta mientras no se cobre por el acceso.'],
  'El artículo 23 separa los derechos de explotación y el 43 delimita la cesión por modalidades. Misma finalidad, ausencia de precio o autorización del directo no amplían por sí solas el alcance a fijación, reproducción o acceso a la carta.', 'modalidades de explotación expresamente previstas');
pi(13, 'duracion', '¿Qué combinación expresa la regla general de duración de los derechos de explotación del artículo 26 del TRLPI?',
  'Vida del autor y setenta años después de su muerte o declaración de fallecimiento.',
  ['Vida del autor y cincuenta años después de su muerte o declaración de fallecimiento.', 'Vida del autor y setenta años después de la primera divulgación lícita de la obra.', 'Setenta años desde la creación y, como mínimo, hasta que se produzca el fallecimiento.'],
  'La referencia general es la muerte o declaración de fallecimiento, no la creación o la publicación. Deben comprobarse las reglas especiales y el régimen transitorio antes de aplicar setenta años a cualquier obra.', 'setenta años después de su muerte');
pi(14, 'duracion', 'Conforme al artículo 30 del TRLPI, si el hecho legal relevante ocurre el 18 de marzo de un año, el cómputo de protección comienza:',
  'El 1 de enero del año siguiente.',
  ['El mismo 18 de marzo de ese año.', 'El 1 de enero del mismo año.', 'El 18 de marzo del año siguiente.'],
  'La regla lleva el comienzo al 1 de enero siguiente al hecho relevante: muerte, declaración de fallecimiento o divulgación lícita según el supuesto. No se cuenta desde el aniversario exacto ni desde enero del año en curso.', 'día 1 de enero del año siguiente');
pi(15, 'duracion', 'La disposición transitoria cuarta del TRLPI remite a la Ley de 1879 para obras creadas por autores:',
  'Fallecidos antes del 7 de diciembre de 1987.',
  ['Cuya obra se divulgó antes del 7 de diciembre de 1987.', 'Cuya obra se registró antes del 7 de diciembre de 1987.', 'Que cedieron explotación antes del 7 de diciembre de 1987.'],
  'El dato de esa disposición es el fallecimiento del autor anterior a la fecha indicada. No lo sustituyas por publicación, inscripción o cesión; tampoco es una regla condicionada al exilio o a la Guerra Civil.', 'fallecidos antes del 7 de diciembre de 1987');
pi(16, 'duracion', 'Al extinguirse los derechos de explotación, el artículo 41 del TRLPI permite utilizar la obra:',
  'Respetando la autoría y la integridad en los términos del artículo 14.',
  ['Respetando la autoría, pero sin sujeción al deber de integridad de la obra.', 'Respetando la integridad, pero sin obligación de reconocer la autoría de la obra.', 'Respetando autoría e integridad y obteniendo una nueva cesión de explotación de los herederos.'],
  'El dominio público no exige una nueva cesión de derechos de explotación ya extinguidos, pero mantiene el respeto a autoría e integridad. La regla no declara libres las nuevas traducciones, interpretaciones o grabaciones que puedan concurrir.', 'la autoría y la integridad');
pi(17, 'limites', '¿Qué combinación se ajusta al uso que exige la copia privada del artículo 31.2 del TRLPI, sin perjuicio de sus demás condiciones?',
  'Persona física; uso privado no profesional ni empresarial; sin fines comerciales.',
  ['Persona física; uso privado profesional; sin comercialización posterior de ejemplares.', 'Persona jurídica; uso interno no empresarial; sin cobro por el acceso a la copia.', 'Persona física; uso empresarial interno; sin comunicación pública posterior de la copia.'],
  'Los requisitos son acumulativos. Uso interno, falta de venta o ausencia de comunicación pública no convierten una copia de trabajo profesional o empresarial en copia privada; además deben revisarse fuente lícita y exclusiones.', 'no profesional ni empresarial');
pi(18, 'limites', '¿Qué inclusión se ajusta al límite de cita del artículo 32.1 del TRLPI, atendiendo a los datos del enunciado?',
  'Un fragmento divulgado, analizado en una obra propia con fin docente, extensión justificada y fuente y autor indicados.',
  ['Un fragmento divulgado, incorporado con finalidad promocional a un cartel, extensión breve y fuente y autor indicados.', 'Un fragmento inédito, analizado en una obra propia con fin docente, extensión justificada y fuente y autor indicados.', 'Un fragmento divulgado, incorporado sin análisis como decoración, finalidad institucional y fuente y autor indicados.'],
  'No basta atribuir ni usar poco texto. La cita exige obra divulgada, inclusión para cita, análisis, comentario o juicio crítico y fines docentes o investigadores, en medida justificada. Promoción, carácter institucional e ineditud no cumplen esa combinación.', 'fines docentes o de investigación', 'alta');
pi(19, 'limites', '¿Qué reproducción contempla el artículo 37.1 del TRLPI para un archivo de titularidad pública?',
  'La realizada sin finalidad lucrativa y exclusivamente para investigación o conservación.',
  ['La realizada sin finalidad lucrativa para cualquier actividad pública de difusión del archivo.', 'La realizada para conservación y posterior comercialización de copias de su colección.', 'La realizada para investigación y puesta abierta de toda la obra en internet por esa finalidad.'],
  'Se acumulan la institución habilitada, ausencia de finalidad lucrativa y destino exclusivo a investigación o conservación. Esa reproducción no concede por sí misma permiso para comercializar o abrir íntegramente la obra en internet.', 'exclusivamente para fines de investigación o conservación');
pi(20, 'contratos', 'Una cesión no menciona tiempo ni territorio. ¿Qué alcance supletorio fija el artículo 43.2 del TRLPI?',
  'Cinco años y el país en el que se realice la cesión.',
  ['Cinco años y los países en los que se comercialice la obra.', 'Tres años y el país en el que se realice la cesión.', 'Tres años y los países en los que se comercialice la obra.'],
  'La omisión del tiempo limita a cinco años; la del territorio, al país de la cesión. No se amplía al mercado efectivo y no debe confundirse con los tres años del contrato de gestión.', 'cinco años');
pi(21, 'contratos', '¿Qué formalización exige el artículo 45 del TRLPI para toda cesión de derechos de explotación?',
  'Por escrito, sin imponer con carácter general escritura pública.',
  ['Por escrito y con inscripción constitutiva en el registro correspondiente.', 'Mediante escritura pública, aunque no se solicite ninguna inscripción registral.', 'Mediante acuerdo verbal acreditado por la entrega y el pago.'],
  'La exigencia es por escrito. El precepto no impone notario o inscripción constitutiva. También regula el requerimiento al cesionario para formalizar y la facultad de resolver si lo incumple; no declara que toda falta inicial de documento equivalga a inexistencia del acuerdo.', 'formalizarse por escrito');
pi(22, 'contratos', 'Un museo adquiere un cuadro original y quiere reproducirlo en una campaña. Conforme al artículo 56.1 del TRLPI, la compra del soporte:',
  'No atribuye por ese solo título derechos de explotación sobre la obra.',
  ['Atribuye reproducción, pero no transformación ni comunicación pública de la obra.', 'Atribuye reproducción y distribución mientras el original permanezca en su colección.', 'Atribuye los usos culturales no lucrativos, pero no la explotación comercial de la obra.'],
  'Soporte y derechos de explotación son planos distintos. El artículo 56.2 contiene una regla particular de exposición pública de ciertos originales, pero no convierte su adquisición en una licencia de reproducción publicitaria.', 'no tendrá, por este solo título, ningún derecho de explotación');
pi(23, 'prestaciones', 'Según el artículo 105 del TRLPI, ¿qué persona queda comprendida también en la definición de artista intérprete o ejecutante?',
  'La directora de orquesta, aunque no componga la obra interpretada.',
  ['La productora del fonograma, aunque no participe en la interpretación.', 'La compositora de la partitura, aunque no intervenga en su ejecución.', 'La editora de la partitura, aunque no dirija ni ejecute la obra.'],
  'La definición comprende al director de escena y de orquesta. Componer, editar o producir pueden generar otros derechos, pero no equivalen por sí solos a interpretar o ejecutar.', 'El director de escena y el director de orquesta');
pi(24, 'prestaciones', 'Conforme al artículo 106 del TRLPI, ¿qué combinación es correcta sobre la fijación de la actuación de un intérprete?',
  'El intérprete tiene el derecho exclusivo y su autorización debe otorgarse por escrito.',
  ['El intérprete tiene el derecho exclusivo y basta una autorización verbal para la fijación.', 'El autor de la obra tiene el derecho exclusivo y su autorización sustituye a la del intérprete.', 'El productor de la actuación tiene el derecho exclusivo y comunica la fijación al intérprete.'],
  'El precepto separa la actuación de la obra interpretada y exige autorización escrita para fijarla. Los derechos o permisos sobre el texto, la música o la producción no sustituyen por sí mismos esa facultad del intérprete.', 'deberá otorgarse por escrito');
pi(25, 'prestaciones', '¿Qué fijación define el artículo 114.1 del TRLPI como fonograma?',
  'La exclusivamente sonora de la ejecución de una obra o de otros sonidos.',
  ['La sonora o audiovisual de la ejecución de una obra musical o escénica.', 'La exclusivamente sonora de una obra musical, excluyendo los demás sonidos.', 'La sonora de una interpretación original, excluyendo fijaciones sin autor identificado.'],
  'Es exclusivamente sonora y puede referirse a ejecución de una obra o a otros sonidos. No exige que toda fijación sea una obra musical original; una fijación de imágenes con sonido pertenece a otro plano.', 'fijación exclusivamente sonora');
pi(26, 'prestaciones', 'Para el artículo 120.1 del TRLPI, una fijación de imágenes puede ser grabación audiovisual:',
  'Con sonido o sin él, sea o no una creación calificable como obra audiovisual.',
  ['Con sonido o sin él, siempre que sea una creación calificable como obra audiovisual.', 'Con sonido incorporado, sea o no una creación calificable como obra audiovisual.', 'Sin sonido incorporado, siempre que documente una obra audiovisual ya protegida.'],
  'Grabación audiovisual y obra audiovisual no son categorías equivalentes. El artículo 120 incluye imágenes con o sin sonido e independientemente de que exista una creación calificable como obra audiovisual.', 'con o sin sonido');
pi(27, 'gestion', 'Una entidad constituida en España pretende obtener la autorización del artículo 147 del TRLPI para la gestión colectiva. ¿Qué característica exige ese artículo?',
  'No tener ánimo de lucro y poder ejercer los derechos confiados conforme a sus estatutos.',
  ['No tener ánimo de lucro y adquirir la titularidad originaria de los derechos que gestione.', 'Tener ánimo de lucro y ejercer los derechos confiados conforme a sus estatutos.', 'Tener ánimo de lucro y representar los derechos de los titulares no adheridos a la entidad.'],
  'El régimen de las entidades autorizadas del artículo 147 exige ausencia de ánimo de lucro y gestión de derechos confiados. No otorga autoría ni representación general de cualquier titular; los operadores independientes tienen un régimen distinto.', 'no podrán tener ánimo de lucro');
pi(28, 'gestion', 'Según el artículo 157 del TRLPI, el consentimiento del titular a la gestión debe:',
  'Constar por escrito para los derechos, categorías, obras o prestaciones y territorios elegidos.',
  ['Constar por escrito para el repertorio presente y futuro y los territorios decididos por la entidad.', 'Referirse al repertorio elegido, pudiendo la entidad ampliar unilateralmente las modalidades gestionadas.', 'Referirse a los territorios elegidos, sin permitir separar categorías de derechos de una misma obra.'],
  'La elección del titular abarca derechos, categorías, tipos de obras o prestaciones y territorios, con consentimiento escrito. La encomienda no obliga a gestionar toda modalidad ni toda la producción futura y no es una autorización unilateralmente ampliable.', 'consentimiento explícito, por escrito');
pi(29, 'gestion', '¿Qué duración y renovación máximas prevé el artículo 158.1 del TRLPI para el contrato de gestión?',
  'Tres años, renovables por periodos de un año.',
  ['Tres años, renovables por periodos de tres años.', 'Cinco años, renovables por periodos de un año.', 'Cinco años, renovables por periodos de cinco años.'],
  'La ley combina tres años iniciales como máximo con renovaciones de un año. No trasladar los cinco años supletorios de una cesión sin tiempo determinado a este contrato de gestión.', 'tres años');
pi(30, 'gestion', 'Para las tarifas generales, el artículo 164.2 del TRLPI exige prever reducciones destinadas a:',
  'Entidades culturales que carezcan de finalidad lucrativa.',
  ['Entidades culturales, aunque desarrollen una finalidad lucrativa.', 'Usuarios sin finalidad lucrativa, aunque su actividad no sea cultural.', 'Entidades culturales públicas, con exclusión de las privadas no lucrativas.'],
  'La regla se refiere a entidades culturales sin finalidad lucrativa, sin reducirlas a titularidad pública. Reducción no equivale a gratuidad y no se amplía a cualquier usuario no lucrativo por esa sola condición.', 'reducciones para las entidades culturales');
pi(31, 'gestion', 'Conforme al artículo 163.1 del TRLPI, las entidades de gestión negocian y contratan autorizaciones:',
  'No exclusivas y bajo remuneración, salvo motivo justificado, de buena fe y con transparencia.',
  ['Exclusivas y bajo remuneración, salvo motivo justificado, de buena fe y con transparencia.', 'No exclusivas y gratuitas cuando el solicitante acredite una finalidad cultural de interés general.', 'Exclusivas y gratuitas cuando el usuario garantice que no transformará el repertorio utilizado.'],
  'El carácter no exclusivo y la remuneración forman parte de la regla. Buena fe y transparencia no convierten la autorización en exclusiva ni establecen una exención general por interés cultural.', 'no exclusivas de los derechos gestionados');
pi(32, 'derechos', 'Un vídeo protegido está disponible para que cada persona elija lugar y momento de acceso. Según el artículo 20.2.i del TRLPI, se trata de:',
  'Puesta a disposición del público, modalidad de comunicación pública.',
  ['Distribución digital de ejemplares, modalidad de transmisión de propiedad.', 'Radiodifusión del vídeo, modalidad de emisión simultánea al público.', 'Alquiler de la obra, modalidad de acceso temporal en soporte tangible.'],
  'La elección individual de lugar y momento caracteriza la puesta a disposición. No equivale por ese solo acceso a vender ejemplares tangibles ni a una emisión simultánea; su encaje es comunicación pública.', 'desde el lugar y en el momento');
pi(33, 'autoria', '¿Qué relación establece el artículo 5 del TRLPI entre autoría y personas jurídicas?',
  'El autor es persona natural; las personas jurídicas pueden beneficiarse de protección en casos expresamente previstos.',
  ['El autor es persona natural; las personas jurídicas solo pueden ser titulares del soporte material de la obra.', 'El autor es quien financia la obra; su carácter natural o jurídico depende de la forma de contratación.', 'El autor es quien divulga la obra; la persona creadora conserva únicamente sus derechos morales.'],
  'El apartado 1 define autor como persona natural creadora y el apartado 2 permite protección a personas jurídicas en casos expresamente previstos. No confundir autoría con financiación o titularidad de derechos, ni excluir a toda persona jurídica de la protección.', 'personas jurídicas en los casos expresamente previstos', 'alta');
revisions.get('m3-pi-20261203-12').source = { lawId: 'rdleg-1-1996', anchorId: 'rdleg-1-1996-a43', reference: 'TRLPI · artículo 43.1; independencia de derechos en el artículo 23', url: 'https://www.boe.es/buscar/act.php?id=BOE-A-1996-8930#a43' };
extra(1, 'autoria', 'Una nueva obra incorpora otra preexistente sin colaboración de su autor. Según el artículo 9 del TRLPI, se califica como:',
  'Compuesta, sin perjuicio de los derechos sobre la obra incorporada.',
  ['En colaboración, por reunir aportaciones de dos autores en un resultado.', 'Colectiva, por integrar una creación preexistente bajo una nueva edición.', 'Independiente, por no participar el autor de la obra preexistente.'],
  'La incorporación sin colaboración define la obra compuesta y no elimina los derechos ni la necesaria autorización sobre la preexistente. Publicar juntas obras autónomas no es lo mismo: ese es el supuesto de independencia del apartado 2.', 'sin la colaboración del autor de esta última');
extra(2, 'contratos', 'Una empleada crea una obra en virtud de su relación laboral, sin pacto escrito sobre explotación. Según el artículo 51.2 del TRLPI, se presume:',
  'Cesión exclusiva con el alcance necesario para la actividad habitual del empresario al entregar la obra.',
  ['Cesión no exclusiva con el alcance necesario para la actividad habitual del empresario al entregar la obra.', 'Cesión exclusiva para la actividad habitual y las nuevas actividades que desarrolle después el empresario.', 'Cesión no exclusiva para las actividades que acuerde el empresario después de la entrega de la obra.'],
  'La presunción es exclusiva, pero delimitada por la actividad habitual al tiempo de entrega. No absorbe derechos morales ni habilita sin límite actividades futuras; prevalece el pacto escrito y software tiene régimen particular.', 'actividad habitual del empresario');
extra(3, 'contratos', '¿Qué posición ocupa un cesionario no exclusivo conforme al artículo 50.1 del TRLPI?',
  'Utiliza la obra según la cesión y concurre con otros cesionarios y con el cedente.',
  ['Utiliza la obra según la cesión y concurre con otros cesionarios, pero excluye al cedente.', 'Utiliza la obra según la cesión y excluye a otros cesionarios, aunque concurre con el cedente.', 'Utiliza la obra según la cesión y puede convertirla en exclusiva notificándolo al cedente.'],
  'La concurrencia incluye a otros cesionarios y al propio cedente. No hay exclusión de ninguno por la mera licencia no exclusiva ni posibilidad de convertirla unilateralmente en exclusiva.', 'concurrencia tanto con otros cesionarios');
extra(4, 'contratos', 'En el contrato de edición del artículo 58 del TRLPI, el autor cede al editor, mediante compensación, los derechos de:',
  'Reproducir y distribuir, por cuenta y riesgo del editor.',
  ['Reproducir y comunicar públicamente, por cuenta y riesgo del editor.', 'Distribuir y transformar, por cuenta y riesgo del autor.', 'Reproducir y distribuir, por cuenta y riesgo del autor.'],
  'La pareja es reproducción y distribución, y el editor actúa por su cuenta y riesgo conforme a las condiciones pactadas. Representación, transformación y otros usos no quedan incluidos por el solo contrato de edición.', 'reproducir su obra y el de distribuirla');
extra(5, 'contratos', 'Sin aplicar las excepciones del artículo 63, ¿qué máximo fija el artículo 60.6 del TRLPI para poner en circulación la primera o única edición?',
  'Dos años desde la entrega de la obra en condiciones adecuadas para reproducirla.',
  ['Dos años desde la firma del contrato, cualquiera que sea la fecha de entrega.', 'Tres años desde la entrega de la obra en condiciones adecuadas para reproducirla.', 'Tres años desde la firma del contrato, cualquiera que sea la fecha de entrega.'],
  'Importan tanto el plazo como su inicio: dos años desde la entrega adecuada al editor. El artículo 63 contiene excepciones para determinadas obras; no cambiar el inicio por firma o inscripción del contrato.', 'dos años');
extra(6, 'contratos', '¿Qué distingue el contrato de representación teatral y ejecución musical del artículo 74 del contrato de edición?',
  'Cede representar o ejecutar públicamente la obra, mediante compensación económica.',
  ['Cede reproducir y distribuir ejemplares de la obra, mediante compensación económica.', 'Cede traducir y adaptar la obra para crear otra, mediante compensación económica.', 'Cede fijar la actuación y distribuir su grabación, mediante compensación económica.'],
  'El objeto específico es representar o ejecutar públicamente. Editar, transformar y fijar o explotar grabaciones son actos distintos y no se deducen automáticamente de una cesión escénica.', 'representar o ejecutar públicamente una obra');
extra(7, 'contratos', 'El artículo 75.1 del TRLPI permite una cesión exclusiva de representación teatral por tiempo cierto. Su duración no puede exceder de:',
  'Cinco años.', ['Tres años.', 'Dos años.', 'Diez años.'],
  'Cinco años es el máximo de exclusiva de este contrato. El mismo artículo trata el número de comunicaciones, temporadas y plazo de primera comunicación: son límites diferentes, no intercambiables.', 'cinco años');
extra(8, 'contratos', 'Si el contrato de representación no determina modalidades autorizadas, el artículo 76 del TRLPI lo limita a:',
  'Recitación y representación en teatros, salas o recintos con entrada de pago.',
  ['Recitación y representación en teatros, salas o recintos de acceso gratuito o de pago.', 'Recitación y representación presencial o retransmitida desde recintos con entrada de pago.', 'Recitación, representación y edición del texto en teatros o salas con entrada de pago.'],
  'La regla supletoria menciona recitación y representación en recintos con entrada de pago. No amplía por sí sola a retransmisión, edición o a cualquier modalidad de acceso: conviene concretar los usos en contrato.', 'recintos cuya entrada requiera el pago');
extra(9, 'autoria', '¿Qué grupo reúne únicamente autores de obra audiovisual enumerados en el artículo 87 del TRLPI?',
  'Director-realizador, guionista y compositor de música creada especialmente para la obra.',
  ['Director-realizador, productor y compositor de música creada especialmente para la obra.', 'Guionista, intérprete protagonista y compositor de música creada especialmente para la obra.', 'Director-realizador, guionista y titular de una composición preexistente incorporada a la obra.'],
  'El artículo 87 enumera dirección-realización, argumento, adaptación, guion o diálogos y música especialmente creada. Productor e intérprete pueden tener derechos propios; incorporar música preexistente no convierte a su titular por ese hecho en autor audiovisual.', 'creadas especialmente para esta obra', 'alta');
extra(10, 'contratos', 'Con los límites del artículo 88 del TRLPI, ¿qué presunción establece el contrato de producción audiovisual?',
  'Cesión exclusiva al productor de reproducción, distribución, comunicación pública y doblaje o subtitulado.',
  ['Cesión no exclusiva al productor de reproducción, distribución, comunicación pública y doblaje o subtitulado.', 'Cesión exclusiva al distribuidor de reproducción y comunicación, reservando siempre el doblaje al productor.', 'Cesión exclusiva al productor de distribución y transformación, reservando siempre la reproducción a los autores.'],
  'La presunción recae en esos derechos y modalidades y es exclusiva. Tiene límites: por ejemplo, en obras cinematográficas se requiere autorización expresa para las modalidades enumeradas en el propio artículo, y existen reservas y remuneraciones específicas.', 'cedidos en exclusiva al productor');
extra(11, 'prestaciones', 'Según el artículo 111 del TRLPI, ¿qué combinación es correcta para las actuaciones colectivas?',
  'Representante por mayoría y por escrito; se exceptúan de la obligación solistas y directores de orquesta o escena.',
  ['Representante por unanimidad y por escrito; se exceptúan de la obligación solistas y directores de orquesta o escena.', 'Representante por mayoría y por escrito; quedan incluidos obligatoriamente solistas y directores de orquesta o escena.', 'Representante por mayoría y acuerdo verbal; se exceptúan de la obligación solistas y directores de orquesta o escena.'],
  'La designación se hace de entre los artistas, por acuerdo mayoritario y por escrito. Solistas y directores de orquesta o escena quedan exceptuados de esa obligación. Cambiar mayoría por unanimidad o suprimir la forma escrita altera la regla.', 'acuerdo mayoritario', 'alta');
extra(12, 'duracion', 'Sin publicación o comunicación de una grabación que active una regla especial, los derechos de explotación del intérprete duran:',
  'Cincuenta años desde el 1 de enero siguiente a la interpretación o ejecución.',
  ['Setenta años desde el 1 de enero siguiente a la interpretación o ejecución.', 'Veinticinco años desde el 1 de enero siguiente a la interpretación o ejecución.', 'Ochenta años desde el 1 de enero siguiente a la interpretación o ejecución.'],
  'El artículo 112 parte de cincuenta años desde la actuación, computados desde enero siguiente. La fijación publicada o comunicada lícitamente dentro del periodo puede cambiar el hecho inicial y, si es fonograma, el plazo.', 'duración de cincuenta años');
extra(13, 'duracion', 'Una interpretación de 2000 se graba en fonograma, se comunica lícitamente al público en 2002 y se publica lícitamente en 2004. Según el artículo 112, ¿desde qué fecha habrán expirado los derechos de explotación del intérprete?',
  'Desde el 1 de enero de 2073.',
  ['Desde el 1 de enero de 2075.', 'Desde el 1 de enero de 2071.', 'Desde el 1 de enero de 2053.'],
  'Para la interpretación fijada en fonograma se toman setenta años desde enero siguiente a la primera publicación o a la comunicación pública anterior. Aquí cuenta 2002: el periodo empieza en 2003 y termina al cerrar 2072. No es el régimen del productor, donde la publicación lícita tiene otra función.', 'la primera comunicación pública, si ésta es anterior', 'alta');
extra(14, 'prestaciones', 'Según el artículo 113 del TRLPI, la oposición del intérprete a deformaciones o alteraciones de su actuación protege:',
  'Su prestigio o reputación frente a las alteraciones que los lesionen.',
  ['Su exclusividad frente a toda interpretación posterior de la misma obra.', 'Su titularidad sobre la composición frente a cualquier adaptación posterior.', 'Su control de distribución frente a toda venta sucesiva de la grabación.'],
  'Es un derecho moral ligado a la actuación y a la lesión de prestigio o reputación. No equivale a ser autor de la composición, a impedir otras interpretaciones o a controlar por ese derecho toda reventa de ejemplares.', 'prestigio o reputación');
extra(15, 'duracion', 'Un fonograma no se publica ni comunica lícitamente durante el periodo inicial. Según el artículo 119 del TRLPI, los derechos de su productor duran:',
  'Cincuenta años desde la grabación, contados desde el 1 de enero siguiente.',
  ['Setenta años desde la grabación, contados desde el 1 de enero siguiente.', 'Veinticinco años desde la grabación, contados desde el 1 de enero siguiente.', 'Ochenta años desde la grabación, contados desde el 1 de enero siguiente.'],
  'La base es cincuenta años. Publicación lícita o, si no la hay, comunicación lícita dentro del periodo inicial pueden activar setenta años y otro hecho de cómputo; no se calcula por muerte del compositor.', 'cincuenta años después de que se haya hecho la grabación');
extra(16, 'duracion', 'Un fonograma se graba en 2000, se comunica lícitamente en 2002 y se publica lícitamente en 2004. Según el artículo 119, ¿desde qué fecha habrán expirado los derechos de su productor?',
  'Desde el 1 de enero de 2075.',
  ['Desde el 1 de enero de 2073.', 'Desde el 1 de enero de 2071.', 'Desde el 1 de enero de 2051.'],
  'Si hay publicación lícita dentro del periodo inicial, el productor tiene setenta años desde esa primera publicación: aquí se cuenta desde enero de 2005 y expira al terminar 2074. No se aplica la comunicación anterior como en el supuesto del intérprete del artículo 112.', 'primera publicación lícita', 'alta');
extra(17, 'duracion', 'Una grabación audiovisual se realiza en 1990 y se divulga lícitamente por primera vez en 2020. Conforme al artículo 125, ¿desde qué fecha habrán expirado los derechos de su productor?',
  'Desde el 1 de enero de 2071.',
  ['Desde el 1 de enero de 2041.', 'Desde el 1 de enero de 2070.', 'Desde el 1 de enero de 2091.'],
  'La divulgación ocurre dentro de los cincuenta años iniciales. Por eso se aplica un periodo de cincuenta años desde enero siguiente a 2020: 2021–2070. Contar desde realización ignoraría la regla especial; setenta años no es el plazo de este productor.', 'cincuenta años desde la divulgación', 'alta');
extra(18, 'duracion', 'Una imagen calificada como mera fotografía del artículo 128 se realiza en 2000 y se publica en 2008. ¿Desde qué fecha habrá expirado esa protección?',
  'Desde el 1 de enero de 2026.',
  ['Desde el 1 de enero de 2034.', 'Desde el 1 de enero de 2051.', 'Desde el 1 de enero de 2071.'],
  'Son veinticinco años desde enero siguiente a la realización, no a la publicación: 2001–2025. La premisa es que sea mera fotografía; una obra fotográfica original tiene otro régimen.', 'fecha de realización de la fotografía', 'alta');
extra(19, 'duracion', 'Quien divulga lícitamente una obra inédita en dominio público obtiene los derechos del artículo 129.1. Según el artículo 130.1, duran:',
  'Veinticinco años desde el 1 de enero siguiente a la divulgación lícita.',
  ['Veinticinco años desde el 1 de enero siguiente al hallazgo del original.', 'Cincuenta años desde el 1 de enero siguiente a la divulgación lícita.', 'Cincuenta años desde el 1 de enero siguiente al hallazgo del original.'],
  'La protección del divulgador tiene plazo y hecho inicial propios: veinticinco años desde enero siguiente a la divulgación lícita. El hallazgo no sustituye a la divulgación y no revive los derechos extinguidos del autor original.', 'veinticinco años');
extra(20, 'defensa', '¿Qué efecto atribuye el artículo 145.3 del TRLPI a la inscripción de derechos en el Registro de la Propiedad Intelectual?',
  'Presunción de existencia y pertenencia en los términos del asiento, salvo prueba en contrario.',
  ['Presunción de existencia y pertenencia en los términos del asiento, sin admitir prueba en contrario.', 'Constitución de existencia y pertenencia desde el asiento, salvo que haya una publicación anterior.', 'Constitución de la titularidad desde el asiento y exclusión de reclamaciones no inscritas previamente.'],
  'La inscripción genera una presunción rebatible, no constituye el derecho. El asiento no impide que otra persona aporte prueba en contrario ni elimina la regla de nacimiento por creación.', 'Se presumirá, salvo prueba en contrario');
extra(21, 'defensa', 'Al valorar daño moral conforme al artículo 140.2 del TRLPI, ¿qué afirmación se ajusta al precepto?',
  'Puede indemnizarse sin probar perjuicio económico, atendiendo a circunstancias, gravedad y difusión ilícita.',
  ['Puede indemnizarse al probar perjuicio económico, atendiendo además a circunstancias, gravedad y difusión ilícita.', 'Se cuantifica por las ventas perdidas, excluyendo la difusión ilícita cuando no se comercialicen ejemplares.', 'Se cuantifica por la remuneración de una licencia, excluyendo las circunstancias personales de la lesión.'],
  'El daño moral es indemnizable aunque no se pruebe perjuicio económico. La ley indica circunstancias de la infracción, gravedad de la lesión y grado de difusión ilícita; no lo reduce a ventas o al precio de una licencia.', 'aun no probada la existencia de perjuicio económico');
extra(22, 'gestion', 'En la solicitud de autorización de una entidad de gestión, el artículo 148.3 del TRLPI establece:',
  'Tres meses desde la presentación; autorización concedida si no se notifica resolución contraria.',
  ['Tres meses desde la presentación; autorización denegada si no se notifica resolución favorable.', 'Seis meses desde la presentación; autorización concedida si no se notifica resolución contraria.', 'Seis meses desde la presentación; autorización denegada si no se notifica resolución favorable.'],
  'Es un plazo de tres meses desde la presentación con efecto estimatorio. No confundir la autorización de la entidad con la licencia que esta concede a un usuario o con procedimientos cuyo silencio es desestimatorio.', 'tres meses desde la presentación de la solicitud');
extra(23, 'gestion', 'Según el artículo 149 del TRLPI, la revocación exige apercibimiento y un plazo de subsanación no inferior a:',
  'Tres meses.', ['Un mes.', 'Seis meses.', 'Doce meses.'],
  'Es el mínimo de subsanación antes de la revocación, no el plazo de silencio de la solicitud inicial. El artículo distingue también cuándo surte efectos la revocación después de su publicación.', 'plazo no inferior a tres meses');
extra(24, 'gestion', '¿Qué combinación caracteriza al operador de gestión independiente del artículo 153 del TRLPI?',
  'Ánimo de lucro y ausencia de propiedad o control de los titulares en los términos legales.',
  ['Ausencia de ánimo de lucro y ausencia de propiedad o control de los titulares en los términos legales.', 'Ánimo de lucro y propiedad o control de los titulares sobre la entidad en los términos legales.', 'Ausencia de ánimo de lucro y propiedad o control de los titulares sobre la entidad en los términos legales.'],
  'El operador independiente combina ánimo de lucro con no pertenecer ni estar controlado por titulares en los términos del artículo. Es la combinación de rasgos, no una supuesta adquisición de autoría, la que permite distinguirlo de otras formas de gestión.', 'ánimo de lucro');
extra(25, 'gestion', 'Una entidad prevé celebrar su asamblea ordinaria una vez cada dos años. Conforme al artículo 160.1 del TRLPI, la regla mínima es:',
  'Convocarla al menos una vez al año.',
  ['Convocarla al menos una vez cada dos años.', 'Convocarla al menos una vez cada tres años.', 'Convocarla al menos una vez cada cuatro años.'],
  'La convocatoria debe ser al menos anual. No confundir esa frecuencia con la duración del contrato de gestión ni con el mandato de los integrantes de otros órganos.', 'al menos una vez al año');
extra(26, 'gestion', 'Según el artículo 162.1 del TRLPI, ¿qué relación existe entre órgano de control interno y poder de gestión y representación?',
  'Supervisa la gestión y no ejerce por sí ese poder, sin perjuicio de las previsiones legales.',
  ['Supervisa la gestión y sustituye automáticamente a los órganos de representación al cerrar el ejercicio.', 'Supervisa la gestión y comparte ordinariamente todas las decisiones ejecutivas con los órganos de representación.', 'Supervisa la gestión y asume su ejecución cuando la asamblea no se reúne dentro del trimestre.'],
  'La ley separa supervisión y ejecución, con las previsiones del propio artículo y del 160.2. No hay sustitución automática ni cogestión general por el mero carácter de órgano de control.', 'no podrá ejercer por sí mismo el poder de gestión');
extra(27, 'gestion', 'Salvo acuerdo contrario, ¿qué plazo fija el artículo 167 del TRLPI para que el usuario comunique información de utilización de derechos?',
  'Noventa días siguientes a la utilización.',
  ['Diez días siguientes a la utilización.', 'Seis meses siguientes a la utilización.', 'Nueve meses siguientes a la utilización.'],
  'Es la regla supletoria de noventa días, con posibilidad de acuerdo. La información del usuario sirve para recaudar y repartir; no es el plazo de publicación de tarifas ni el de reparto a titulares.', 'noventa días');
extra(28, 'gestion', 'Conforme al artículo 168 del TRLPI, la ventanilla única de facturación y pago permite al usuario:',
  'Conocer costes individuales y totales de repertorios y realizar el pago correspondiente.',
  ['Conocer el coste total agregado, quedando excluido el detalle individual de los repertorios.', 'Conocer costes individuales, debiendo efectuar el pago por vías separadas fuera de la ventanilla.', 'Conocer el coste de un repertorio, con exclusión de los derechos de las otras entidades participantes.'],
  'La función incluye información individual y total y el pago correspondiente. No se limita a ofrecer una cifra agregada ni a informar sin permitir pago; tampoco convierte derechos distintos en una licencia universal.', 'coste individual y total');
extra(29, 'gestion', 'Un titular encomienda derechos a una entidad de gestión. Según el artículo 169 del TRLPI, ¿qué ocurre con las autorizaciones no comerciales?',
  'Puede otorgarlas sin exclusiva conforme a los términos previstos en los estatutos de la entidad.',
  ['Puede otorgarlas en exclusiva conforme a los términos previstos en los estatutos de la entidad.', 'Debe revocar previamente toda la encomienda antes de otorgar una autorización no comercial.', 'Puede otorgarlas sin exclusiva prescindiendo de los términos previstos en los estatutos de la entidad.'],
  'La encomienda no elimina esa facultad del titular, pero la ley la configura como autorización no exclusiva y remite a términos estatutarios. Tampoco significa que un usuario pueda usar la obra por declararse no comercial.', 'autorizaciones no exclusivas');
extra(30, 'gestion', 'Una entidad recauda derechos durante 2025 y no existen razones objetivas de demora. Según el plazo general del artículo 177.1 del TRLPI, el reparto y pago deben efectuarse como máximo:',
  'Dentro de los nueve meses contados desde el 1 de enero de 2026.',
  ['Dentro de los seis meses contados desde el 1 de enero de 2026.', 'Dentro de los doce meses contados desde el 1 de enero de 2026.', 'Dentro de los nueve meses contados desde el 1 de enero de 2027.'],
  'La regla combina nueve meses con enero del año siguiente a la recaudación. La ley admite razones objetivas de demora en sus términos; el enunciado las excluye para poder aplicar el máximo general sin ambigüedad.', 'nueve meses desde el 1 de enero del año siguiente', 'alta');
extra(31, 'gestion', '¿Qué plazo y órgano se corresponden con la elaboración del informe anual de transparencia del artículo 189.1 del TRLPI?',
  'Órganos de gobierno y representación; tres meses siguientes al cierre del ejercicio anterior.',
  ['Asamblea general; tres meses siguientes al cierre del ejercicio anterior.', 'Órganos de gobierno y representación; seis meses siguientes al cierre del ejercicio anterior.', 'Asamblea general; seis meses siguientes al cierre del ejercicio anterior.'],
  'La elaboración corresponde a órganos de gobierno y representación en tres meses. La asamblea aprueba en seis meses: cambiar órgano o fase genera una alternativa cercana, pero incorrecta para la elaboración.', 'dentro de los tres meses siguientes');
extra(32, 'gestion', 'Conforme al artículo 189.3 del TRLPI, la aprobación del informe anual de transparencia corresponde a:',
  'La asamblea general, dentro de los seis meses siguientes al cierre del ejercicio anterior.',
  ['La asamblea general, dentro de los tres meses siguientes al cierre del ejercicio anterior.', 'Los órganos de gobierno, dentro de los seis meses siguientes al cierre del ejercicio anterior.', 'Los órganos de gobierno, dentro de los tres meses siguientes al cierre del ejercicio anterior.'],
  'La asamblea aprueba en seis meses; los órganos de gobierno elaboran en tres. Los plazos no se cuentan desde el primer uso del repertorio ni desde la firma de un contrato de gestión.', 'asamblea general deberá aprobar');
extra(33, 'gestion', '¿En qué plazo exige el artículo 185 del TRLPI publicar tarifas generales y memoria económica desde su establecimiento o última modificación?',
  'Dentro de diez días.', ['Dentro de treinta días.', 'Dentro de sesenta días.', 'Dentro de noventa días.'],
  'La publicidad debe producirse en diez días e incluye las condiciones contempladas por el precepto. Noventa días es la regla supletoria de información del usuario sobre usos, no la de publicación de tarifas.', 'diez días');
extra(34, 'defensa', '¿Qué reparto de funciones entre las dos Secciones de la Comisión de Propiedad Intelectual recoge el artículo 193 del TRLPI?',
  'Primera: mediación, arbitraje, tarifas y control; Segunda: salvaguarda en el entorno digital.',
  ['Primera: salvaguarda digital y control; Segunda: mediación, arbitraje y determinación de tarifas.', 'Primera: mediación y salvaguarda digital; Segunda: arbitraje, tarifas y control de estas.', 'Primera: determinación de tarifas; Segunda: mediación, arbitraje, control y salvaguarda digital.'],
  'La Primera reúne las funciones indicadas de mediación, arbitraje, determinación de tarifas y control. La Segunda se ocupa de la salvaguarda de derechos frente a las vulneraciones en el entorno digital reguladas por la ley.', 'dos Secciones');
extra(35, 'defensa', 'Según el artículo 195.1 del TRLPI, el procedimiento de la Sección Segunda tiene por objeto:',
  'Restablecer la legalidad frente a vulneraciones por responsables de servicios de la sociedad de la información.',
  ['Determinar tarifas generales ante desacuerdos entre entidades de gestión y usuarios de sus repertorios digitales.', 'Mediar con efecto arbitral en los desacuerdos sobre contratos de explotación de repertorios ofrecidos en línea.', 'Resolver las diferencias de reparto entre titulares de derechos gestionados mediante plataformas de acceso digital.'],
  'Se trata de salvaguarda frente a vulneraciones y restablecimiento de legalidad, con presupuestos y garantías propios. Tarifas, mediación o conflictos de reparto no son por sí mismos el objeto que define ese apartado.', 'restablecimiento de la legalidad');
extra(36, 'limites', 'Tras búsqueda diligente, un archivo localiza a un cotitular de derechos pero no al otro. Según el artículo 37 bis.2 del TRLPI, la utilización conforme a ese régimen:',
  'Debe respetar los derechos del titular localizado y, en su caso, obtener su autorización.',
  ['Queda dispensada de autorización del titular localizado por no haberse localizado a todos los cotitulares.', 'Queda excluida del régimen hasta que todos los titulares hayan fallecido o sean localizados.', 'Debe limitarse a identificar al titular localizado, sin necesidad de comprobar sus facultades de autorización.'],
  'La búsqueda infructuosa respecto de unos titulares no borra los derechos de otros identificados y localizados. Hay que respetarlos y, en su caso, obtener autorización, además de cumplir las restantes condiciones del régimen de obras huérfanas.', 'necesidad de la correspondiente autorización', 'alta');
extra(37, 'limites', '¿Qué supuesto cumple el requisito de ubicación del artículo 35.2 del TRLPI para reproducir y comunicar por fotografía una obra?',
  'Una escultura situada permanentemente en una plaza pública.',
  ['Una escultura cedida para una exposición temporal en una plaza pública.', 'Una escultura situada en un jardín privado visible desde una calle pública.', 'Una escultura expuesta temporalmente en un recinto municipal abierto al público.'],
  'El límite exige situación permanente en parques, calles, plazas u otras vías públicas. Titularidad municipal, visibilidad desde la calle o acceso público temporal no sustituyen ese requisito de permanencia y lugar.', 'situadas permanentemente');
extra(38, 'limites', 'Para ejecutar música en un acto oficial, ¿qué combinación exige el artículo 38 del TRLPI para no precisar autorización de sus titulares?',
  'Acceso gratuito y ausencia de remuneración específica a los artistas por esa actuación.',
  ['Acceso gratuito y remuneración específica a los artistas con cargo al presupuesto público.', 'Acceso de pago limitado a costes y ausencia de remuneración específica a los artistas.', 'Acceso de pago limitado a costes y remuneración específica a los artistas por la actuación.'],
  'Gratuidad del acceso y ausencia de remuneración específica por esa actuación son condiciones conjuntas. No equivale a que los artistas nunca puedan ser asalariados; el dato es la remuneración específica por esa actuación y el carácter del acto.', 'remuneración específica');
extra(39, 'limites', 'Para la parodia de una obra divulgada del artículo 39 del TRLPI, la dispensa de consentimiento exige:',
  'Que no haya riesgo de confusión ni se cause daño a la obra original o a su autor.',
  ['Que no haya riesgo de confusión, aunque se cause daño a la obra original o a su autor.', 'Que no se cause daño a la obra original, aunque exista riesgo de confusión con la parodia.', 'Que no exista finalidad lucrativa, aunque haya riesgo de confusión o daño al autor.'],
  'Son requisitos acumulativos: ausencia de confusión y de daño en los términos del precepto. La falta de ánimo de lucro no sustituye a ninguno y la ley no fija un máximo universal de segundos o palabras.', 'no implique riesgo de confusión');
extra(40, 'limites', 'El artículo 31 ter.1 permite ciertos actos sobre obras divulgadas para personas con discapacidad. ¿Qué combinación de requisitos es correcta?',
  'Sin finalidad lucrativa, relación directa con la discapacidad, medio adaptado y límite de lo necesario.',
  ['Sin finalidad lucrativa, finalidad cultural general, medio adaptado y límite de lo necesario.', 'Con finalidad lucrativa, relación directa con la discapacidad, medio adaptado y límite de lo necesario.', 'Sin finalidad lucrativa, relación directa con la discapacidad, medio ordinario y libre extensión de la adaptación.'],
  'La relación con la discapacidad, el medio adaptado, la necesidad y la ausencia de finalidad lucrativa se acumulan. No basta una finalidad cultural general ni se autoriza extender el uso por encima de lo que exige la discapacidad.', 'se limiten a lo que esta exige');
extra(41, 'contratos', 'Como regla general de la cesión onerosa del artículo 46.1 del TRLPI, la remuneración del autor consiste en:',
  'Participación proporcional en los ingresos de explotación, en la cuantía convenida.',
  ['Participación proporcional en el beneficio neto, después de deducir todos los costes del cesionario.', 'Cantidad a tanto alzado como regla general, revisable si el cesionario obtiene beneficios.', 'Participación fijada por el editor después de recuperar la inversión inicial de producción.'],
  'La referencia legal son ingresos de explotación y cuantía convenida, no una regla general de beneficio neto o decisión posterior del editor. La ley admite tanto alzado en supuestos determinados, que no sustituyen sin más la regla proporcional.', 'ingresos de la explotación');
extra(42, 'contratos', 'Sin un pacto, convenio o acuerdo sectorial que prevea el procedimiento de revisión al que remite el artículo 47.2 del TRLPI, la facultad de revisión puede ejercitarse:',
  'Dentro de los diez años siguientes al de la cesión.',
  ['Dentro de los cinco años siguientes al de la cesión.', 'Dentro de los tres años siguientes al de la cesión.', 'Dentro de los veinte años siguientes al de la cesión.'],
  'El plazo legal es diez años siguientes al de la cesión, bajo las condiciones y exclusiones del artículo. La revisión responde a manifiesta desproporción entre remuneración inicial e ingresos subsiguientes; no es una prórroga de duración del derecho de autor.', 'diez años siguientes al de la cesión');
extra(43, 'contratos', 'En el régimen general del artículo 48 bis.3 del TRLPI, sin los pactos allí previstos, la revocación por falta de explotación exige:',
  'Cinco años desde la autorización o cesión y comunicación fijando un plazo no inferior a un año.',
  ['Tres años desde la autorización o cesión y comunicación fijando un plazo no inferior a un año.', 'Cinco años desde la autorización o cesión y comunicación fijando un plazo no inferior a tres meses.', 'Tres años desde la autorización o cesión y comunicación fijando un plazo no inferior a tres meses.'],
  'La regla combina cinco años y un plazo de comunicación no inferior a uno. Hay condiciones y exclusiones, entre ellas obras colectivas, en colaboración y software. Transcurrido el plazo de la comunicación, puede decidirse resolver o poner fin a la exclusividad.', 'plazo no inferior a un año', 'alta');
extra(44, 'contratos', 'Si la remuneración del contrato de edición es proporcional, el artículo 64.5 del TRLPI obliga a liquidar y rendir cuentas al autor, al menos:',
  'Una vez cada año.', ['Una vez cada dos años.', 'Una vez cada tres años.', 'Una vez cada cinco años.'],
  'La liquidación y rendición de cuentas deben ser como mínimo anuales. El precepto exige además la documentación sobre fabricación, distribución y existencias; no basta diferir todo al agotamiento de la edición.', 'una vez cada año');
const retiredIds = [
  'ref-extra3-11-01', 'ref-extra3-11-02', 'ref-extra3-11-03',
  'm3-reinforce-20260801-011-01', 'm3-reinforce-20260801-011-02',
  'ref-extra3-28-01', 'ref-extra3-28-02',
  'm3-reinforce-20260801-028-01', 'm3-reinforce-20260801-028-02'
];
const retired = new Set(retiredIds);
if (revisions.size !== 106 || retired.size !== 9) throw Error('La revisión debe cubrir las 115 preguntas: 106 legales y 9 retiradas.');
const selected = new Set([...revisions.keys(), ...retired]);
for (const q of questions.filter(q => ['especifico-11', 'especifico-28'].includes(q.topicId) && q.active === true)) {
  if (!selected.has(q.id)) throw Error(`Pregunta activa sin decisión editorial: ${q.id}`);
}
const evidence = new Map(), issues = [];
for (const [id, r] of revisions) {
  const q = byId.get(id), source = r.source || q.source;
  if (!lawHtml.has(source.lawId)) lawHtml.set(source.lawId, await readFile(new URL(`data/laws/${source.lawId}.html`, root), 'utf8'));
  const escaped = source.anchorId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const raw = lawHtml.get(source.lawId).match(new RegExp(`<article\\b[^>]*id="${escaped}"[\\s\\S]*?<\\/article>`))?.[0];
  const article = norm((raw || '').replace(/<blockquote[\s\S]*?<\/blockquote>/g, ''));
  const index = article.toLocaleLowerCase('es').indexOf(norm(r.evidence).toLocaleLowerCase('es'));
  if (!raw || index < 0) { issues.push({ id, anchor: source.anchorId, missingEvidence: r.evidence }); continue; }
  evidence.set(id, { source, articleSha256: sha(article), excerpt: article.slice(Math.max(0, index - 80), Math.min(article.length, index + r.evidence.length + 160)) });
}
if (issues.length) throw Error(JSON.stringify(issues, null, 2));
const report = [];
const previousReport = JSON.parse(await readFile(new URL('data/imports/m3-pci-pi-editorial-review-20261203.json', root), 'utf8').catch(error => { if (error.code === 'ENOENT') return '{"questions":[]}'; throw error; }));
const originalHashes = new Map(previousReport.questions.map(q => [q.id, q.beforeSha256]));
for (const q of questions) {
  if (!selected.has(q.id)) continue;
  const before = originalHashes.get(q.id) || sha(q);
  if (retired.has(q.id)) {
    q.active = false;
    q.editorialStatus = 'retired-nonlegal-priority-scope';
    q.editorialReview = { status: 'retired-after-review', revision: 'm3-115-law-review-v1', reviewedAt: '2026-12-03', reason: 'Fuente estadística o de planificación, no precepto legal de estos temas. Se conserva para historial y sesiones guardadas, pero no se selecciona en nuevos tests.' };
    report.push({ id: q.id, topicId: q.topicId, decision: 'retired', beforeSha256: before, afterSha256: sha(q), source: q.source, reason: q.editorialReview.reason });
    continue;
  }
  const r = revisions.get(q.id), e = evidence.get(q.id);
  const wrong = r.wrong.slice();
  // El acierto conserva su ID incluso si había una sesión empezada antes de actualizar.
  q.options = q.options.map(o => ({ ...o, text: o.id === q.correctOptionId ? r.correct : wrong.shift() }));
  q.prompt = r.prompt;
  q.active = true;
  q.explanation = r.explanation;
  q.source = e.source;
  q.source.url = q.source.url.split('#')[0] + '#' + q.source.anchorId.slice(q.source.lawId.length + 1);
  q.studyGroup = r.group;
  q.editorialReview = { status: 'law-and-distractors-reviewed', revision: 'm3-115-law-review-v1', reviewedAt: '2026-12-03', difficultyIntent: r.difficulty, note: 'Fuente y ancla contrastadas; distractores de conceptos próximos y revisión de longitud. Nivel pretendido, no dificultad calibrada empíricamente.', evidenceNeedle: r.evidence };
  report.push({ id: q.id, topicId: q.topicId, decision: 'rewritten', beforeSha256: before, afterSha256: sha(q), source: e.source, articleSha256: e.articleSha256, evidence: e.excerpt, testedPhrase: r.evidence, group: r.group, difficultyIntent: r.difficulty, optionWords: q.options.map(o => ({ id: o.id, correct: o.id === q.correctOptionId, words: o.text.split(/\s+/).length })) });
}
await writeFile(path, JSON.stringify(questions, null, 2) + '\n');
await writeFile(new URL('data/imports/m3-pci-pi-editorial-review-20261203.json', root), JSON.stringify({ reviewedAt: '2026-12-03', revision: 'm3-115-law-review-v1', coverage: { reviewed: report.length, rewritten: revisions.size, retired: retired.size, added: 0 }, criteria: ['Precepto legal y ancla exacta; evidencia textual trazable.', 'Una respuesta inequívoca; distractores de condiciones, sujetos o conceptos próximos.', 'Opciones paralelas y control de pistas por longitud; las métricas no sustituyen juicio editorial.', 'Conservación de IDs, IDs de opciones y respuesta correcta para compatibilidad con el progreso.', 'Los pesos y formatos del examen no se modifican.'], questions: report }, null, 2) + '\n');
console.log(JSON.stringify({ reviewed: report.length, rewritten: revisions.size, retired: retired.size, activeByTopic: Object.fromEntries(['especifico-11', 'especifico-28'].map(id => [id, questions.filter(q => q.topicId === id && q.active === true).length])) }));
