import type { InstrumentoEnsino, TemaDoDicionario, TermoDoDicionario } from '@mgb/contratos';
import { buscarAula, TRILHAS } from './trilhas.js';

/*
 * O dicionário do músico (licença CC BY-SA 4.0, como as aulas). Escrito para quem está começando:
 * uma ideia por frase, e o que a palavra muda na hora de tocar.
 */

type Escrito = Omit<TermoDoDicionario, 'aulas' | 'outros' | 'som' | 'veja'> & {
  outros?: string[]; som?: TermoDoDicionario['som']; veja?: string[];
  /** Outras formas da palavra nas aulas, além do nome, dos outros nomes e do plural com "s". */
  formas?: string[];
  /** Expressões das aulas em que a palavra quer dizer outra coisa. */
  menos?: string[];
  /** Só estes instrumentos usam a palavra neste sentido. */
  so?: InstrumentoEnsino[];
};

const CORDAS: InstrumentoEnsino[] = ['violao', 'guitarra', 'baixo'];
const DO = [60, 64, 67];
const DO_MENOR = [60, 63, 67];
const ESCALA_DE_DO = [60, 62, 64, 65, 67, 69, 71, 72];

const doTema = (tema: TemaDoDicionario, termos: Omit<Escrito, 'tema'>[]): Escrito[] => termos.map((t) => ({ ...t, tema }));

const ESCRITOS: Escrito[] = [
  ...doTema('notas', [
    { id: 'tom', termo: 'Tom', outros: ['Tonalidade'], formas: ['tons'], menos: ['meio tom'], texto: 'A nota e a escala em que a música se apoia. Uma música em Sol maior descansa quando chega no acorde de Sol. Mudar o tom deixa tudo mais agudo ou mais grave, sem mudar a melodia.', veja: ['tonica', 'escala', 'transpor', 'modulacao'] },
    { id: 'tonica', termo: 'Tônica', texto: 'A primeira nota da escala, que dá nome ao tom. É onde a música soa em casa.', veja: ['tom', 'fundamental'] },
    { id: 'escala', termo: 'Escala', texto: 'Uma fila de notas em ordem, do grave ao agudo, que combinam entre si. A de Dó maior é Dó, Ré, Mi, Fá, Sol, Lá, Si, Dó.', som: { legenda: 'Escala de Dó maior', passos: ESCALA_DE_DO.map((n) => [n]) }, veja: ['tom', 'pentatonica', 'meio-tom'] },
    { id: 'pentatonica', termo: 'Pentatônica', texto: 'Uma escala de cinco notas. Quase não tem nota que soe errada, por isso é o começo de muitos solos.', som: { legenda: 'Pentatônica de Lá menor', passos: [57, 60, 62, 64, 67, 69].map((n) => [n]) }, veja: ['escala'] },
    { id: 'meio-tom', termo: 'Meio tom', outros: ['Semitom'], formas: ['meio em meio tom', 'meios tons'], texto: 'A menor distância entre duas notas no teclado e no braço: uma tecla para a vizinha, contando as pretas, ou uma casa para a seguinte. Dois meios tons fazem um tom inteiro.', som: { legenda: 'Mi e Fá', passos: [[64], [65]] }, veja: ['sustenido', 'bemol', 'casa'] },
    { id: 'sustenido', termo: 'Sustenido', outros: ['#'], texto: 'Meio tom acima da nota. Fá# é a tecla preta logo à direita do Fá, ou uma casa à frente dele no braço.', som: { legenda: 'Fá e Fá#', passos: [[65], [66]] }, veja: ['bemol', 'meio-tom'] },
    { id: 'bemol', termo: 'Bemol', outros: ['♭'], formas: ['bemóis'], texto: 'Meio tom abaixo da nota. Si♭ é a tecla preta logo à esquerda do Si. É a mesma tecla do Lá#: o nome depende do tom da música.', som: { legenda: 'Si e Si♭', passos: [[71], [70]] }, veja: ['sustenido', 'meio-tom'] },
    { id: 'intervalo', termo: 'Intervalo', texto: 'A distância entre duas notas. O nome vem de contar os degraus da escala, com a primeira e a última na conta: de Dó a Mi são três, então é uma terça.', veja: ['terca', 'quinta', 'oitava'] },
    { id: 'terca', termo: 'Terça', texto: 'A terceira nota, contando a de partida: de Dó, é o Mi. No acorde, ela decide se ele é maior ou menor. No canto, é a segunda voz mais comum.', som: { legenda: 'Dó, Mi e os dois juntos', passos: [[60], [64], [60, 64]] }, veja: ['maior-e-menor', 'segunda-voz', 'intervalo'] },
    { id: 'quinta', termo: 'Quinta', texto: 'A quinta nota, contando a de partida: de Dó, é o Sol. Dá firmeza ao acorde sem dizer se ele é maior ou menor.', som: { legenda: 'Dó, Sol e os dois juntos', passos: [[60], [67], [60, 67]] }, veja: ['power-chord', 'fundamental', 'intervalo'] },
    { id: 'oitava', termo: 'Oitava', texto: 'A mesma nota, mais aguda ou mais grave: de um Dó até o próximo Dó.', som: { legenda: 'Dó e o Dó de cima', passos: [[60], [72]] }, veja: ['intervalo', 'unissono'] },
    { id: 'grave-e-agudo', termo: 'Grave e agudo', outros: ['Altura'], formas: ['grave', 'agudo', 'aguda'], texto: 'Grave é o som grosso, como o do baixo. Agudo é o som fino, como o de um apito. Não é o volume: dá para tocar um grave bem baixinho.', som: { legenda: 'Grave e depois agudo', passos: [[43], [79]] }, veja: ['oitava'] },
    { id: 'transpor', termo: 'Transpor', outros: ['Mudar o tom'], texto: 'Levar a música inteira para outro tom, andando a mesma distância em todas as notas e acordes. É o que se faz quando a música está alta ou baixa para quem canta.', veja: ['tom', 'capotraste', 'graus'] },
    { id: 'modulacao', termo: 'Modulação', outros: ['Subir o tom'], texto: 'Mudar de tom no meio da música. É comum subir um tom inteiro no último refrão. A banda precisa combinar antes em qual acorde vira.', som: { legenda: 'Dó, depois Lá, que prepara, e Ré', passos: [DO, [61, 64, 69], [62, 66, 69]] }, veja: ['tom', 'transpor'] },
  ]),
  ...doTema('acordes', [
    { id: 'acorde', termo: 'Acorde', texto: 'Três ou mais notas que soam juntas. O de Dó maior é Dó, Mi e Sol.', som: { legenda: 'Dó, Mi, Sol e o acorde', passos: [[60], [64], [67], DO] }, veja: ['maior-e-menor', 'fundamental', 'cifra'] },
    { id: 'cifra', termo: 'Cifra', texto: 'A letra que diz qual acorde tocar. A é Lá, B é Si, C é Dó, D é Ré, E é Mi, F é Fá e G é Sol. Um "m" do lado quer dizer menor: Am é Lá menor.', veja: ['acorde', 'acorde-com-barra'] },
    { id: 'maior-e-menor', termo: 'Maior e menor', formas: ['maior ou menor', 'maior nem menor', 'terça maior'], texto: 'Dois jeitos do mesmo acorde. A diferença é uma nota só, a do meio: no menor, ela fica meio tom mais baixa. Muita gente ouve o maior como mais aberto e o menor como mais recolhido.', som: { legenda: 'Dó maior e Dó menor', passos: [DO, DO_MENOR] }, veja: ['terca', 'acorde'] },
    { id: 'fundamental', termo: 'Fundamental', formas: ['fundamentais'], texto: 'A nota que dá nome ao acorde: em Lá menor (Am), é o Lá. É a nota mais comum do baixo e da mão esquerda do teclado.', veja: ['acorde', 'tonica', 'quinta'] },
    { id: 'inversao', termo: 'Inversão', formas: ['inversões'], texto: 'O mesmo acorde com as notas em outra ordem. Dó, Mi, Sol pode virar Mi, Sol, Dó. Serve para a mão andar pouco de um acorde para o outro.', som: { legenda: 'Três jeitos de Dó maior', passos: [DO, [64, 67, 72], [67, 72, 76]] }, veja: ['acorde-com-barra', 'acorde'] },
    { id: 'acorde-com-barra', termo: 'Acorde com barra', outros: ['Baixo invertido'], formas: ['acordes com barra', 'depois da barra', 'a barra', 'uma barra'], texto: 'Na cifra D/F#, o acorde é Ré e a nota mais grave é Fá#. A letra depois da barra é a do baixo.', som: { legenda: 'G, D/F# e Em', passos: [[43, 59, 62, 67], [42, 57, 62, 66], [40, 55, 59, 64]] }, veja: ['inversao', 'cifra'] },
    { id: 'progressao', termo: 'Progressão', outros: ['Sequência de acordes'], formas: ['progressões', 'sequência'], so: ['teclado', 'violao', 'guitarra'], texto: 'A ordem em que os acordes aparecem. Muitas músicas de louvor usam os mesmos quatro, em ordens diferentes.', som: { legenda: 'C, G, Am e F', passos: [DO, [59, 62, 67], [60, 64, 69], [60, 65, 69]] }, veja: ['graus', 'acorde'] },
    { id: 'graus', termo: 'Graus', outros: ['Números romanos', 'Campo harmônico'], formas: ['I–V–vi–IV', 'vi–IV–I–V'], texto: 'Os acordes do tom numerados: I é o primeiro, IV o quarto, V o quinto, e em minúscula, como vi, são os menores. Quem pensa em graus toca a mesma música em qualquer tom.', veja: ['progressao', 'transpor', 'tom'] },
    { id: 'power-chord', termo: 'Power chord', outros: ['Acorde de quinta'], texto: 'Só a fundamental e a quinta, sem a nota que diria se é maior ou menor. Na cifra leva um 5: E5. Aguenta bem a distorção da guitarra.', som: { legenda: 'E5', passos: [[40, 47, 52]] }, veja: ['quinta', 'fundamental', 'distorcao'] },
    { id: 'sus4', termo: 'Acorde sus4', outros: ['Suspenso'], formas: ['sus4', 'suspensa', 'Gsus4', 'Dsus4'], texto: 'A nota do meio do acorde sobe e fica no ar, pedindo para voltar. Tocar o sus4 e depois o acorde comum dá a sensação de descanso.', som: { legenda: 'Gsus4 e G', passos: [[55, 60, 62], [55, 59, 62]] }, veja: ['maior-e-menor', 'resolver'] },
    { id: 'resolver', termo: 'Resolver', outros: ['Resolução'], texto: 'Sair de um acorde que deixa tensão e chegar em um que descansa. O V quase sempre quer voltar para o I.', som: { legenda: 'G7 e C', passos: [[55, 59, 62, 65], [55, 60, 64]] }, veja: ['graus', 'sus4'] },
    { id: 'acorde-com-setima', termo: 'Acorde com sétima', outros: ['Sétima'], formas: ['Em7'], texto: 'O acorde ganha mais uma nota, a sétima a partir da fundamental. G7 puxa para o Dó; Em7 deixa o Mi menor mais macio.', som: { legenda: 'Em e Em7', passos: [[52, 55, 59, 64], [52, 55, 59, 62]] }, veja: ['acorde', 'resolver'] },
    { id: 'arpejo', termo: 'Arpejo', texto: 'As notas do acorde tocadas uma de cada vez, e não juntas.', som: { legenda: 'Arpejo de Dó maior', passos: [[60], [64], [67], [72]] }, veja: ['acorde', 'dedilhado'] },
  ]),
  ...doTema('ritmo', [
    { id: 'pulso', termo: 'Pulso', texto: 'A marcação regular que faz a pessoa bater o pé. A banda inteira toca em cima dele, mesmo quando ninguém o toca.', veja: ['bpm', 'compasso', 'metronomo'] },
    { id: 'bpm', termo: 'BPM', outros: ['Andamento', 'Batidas por minuto'], texto: 'A velocidade da música: quantas batidas cabem em um minuto. Perto de 70 é lenta; perto de 130 é bem animada.', veja: ['pulso', 'metronomo'] },
    { id: 'metronomo', termo: 'Metrônomo', outros: ['Clique'], texto: 'O aparelho, ou o app, que marca o pulso com um som igual do começo ao fim. Mostra se você corre ou atrasa.', veja: ['pulso', 'bpm'] },
    { id: 'compasso', termo: 'Compasso', texto: 'Um grupo de tempos que se repete. Em 4/4, conte até quatro e volte para o um. O tempo 1 costuma ser o mais forte.', veja: ['tempo', 'quatro-por-quatro', 'tres-por-quatro', 'seis-por-oito'] },
    { id: 'tempo', termo: 'Tempo', outros: ['Tempo 1'], menos: ['mesmo tempo', 'tempo todo'], texto: 'Cada batida do pulso dentro do compasso. "Entrar no 1" é tocar na primeira batida.', veja: ['compasso', 'pulso', 'contratempo'] },
    { id: 'quatro-por-quatro', termo: '4/4', outros: ['Quatro por quatro'], texto: 'Compasso de quatro tempos: UM, dois, três, quatro. É o da maioria das músicas de louvor.', veja: ['compasso', 'tres-por-quatro'] },
    { id: 'tres-por-quatro', termo: '3/4', outros: ['Três por quatro', 'Valsa'], texto: 'Compasso de três tempos: UM, dois, três. É o da valsa e de muitos hinos.', veja: ['compasso', 'seis-por-oito'] },
    { id: 'seis-por-oito', termo: '6/8', outros: ['Seis por oito'], texto: 'Seis batidas rápidas em dois grupos de três: UM, dois, três, QUATRO, cinco, seis. O apoio no 1 e no 4 dá o balanço de muita música lenta de adoração.', veja: ['compasso', 'colcheia'] },
    { id: 'colcheia', termo: 'Colcheia', texto: 'Metade de um tempo no 4/4. Conta-se "um e dois e": cada número e cada "e" é uma colcheia.', veja: ['semicolcheia', 'contratempo', 'tempo'] },
    { id: 'semicolcheia', termo: 'Semicolcheia', texto: 'Um quarto de tempo: cabem quatro em cada batida do 4/4. É a metade de uma colcheia. Conta-se "um i e a".', veja: ['colcheia'] },
    { id: 'contratempo', termo: 'Contratempo', outros: ['O "e" do tempo'], formas: ['"e" do 2', '"e" do 3', 'no "e"'], texto: 'O meio do caminho entre dois tempos, o "e" da contagem "um e dois e". Tocar ali dá movimento.', veja: ['sincope', 'colcheia', 'tempo'] },
    { id: 'sincope', termo: 'Síncope', texto: 'Uma nota que começa em um lugar fraco e continua por cima do tempo forte. O corpo sente o tempo, mas a nota já tinha chegado.', veja: ['contratempo', 'groove'] },
    { id: 'groove', termo: 'Groove', outros: ['Balanço'], texto: 'O jeito de o ritmo andar e dar vontade de se mexer. Vem das notas, dos silêncios e de todos tocarem juntos.', veja: ['levada', 'pausa'] },
    { id: 'pausa', termo: 'Pausa', outros: ['Silêncio'], texto: 'O silêncio que faz parte da música e tem duração, como uma nota. Contar a pausa é tão importante quanto tocar.', veja: ['compasso', 'groove'] },
  ]),
  ...doTema('instrumentos', [
    { id: 'casa', termo: 'Casa', so: CORDAS, texto: 'O espaço entre dois trastes no braço do violão, da guitarra ou do baixo. Cada casa à frente sobe meio tom.', veja: ['traste', 'corda-solta', 'meio-tom'] },
    { id: 'traste', termo: 'Traste', so: CORDAS, texto: 'O filete de metal que atravessa o braço. Apertar a corda logo atrás dele faz a nota soar limpa.', veja: ['casa'] },
    { id: 'corda-solta', termo: 'Corda solta', formas: ['cordas soltas'], so: CORDAS, texto: 'A corda tocada sem apertar nenhuma casa.', veja: ['casa', 'capotraste'] },
    { id: 'pestana', termo: 'Pestana', so: CORDAS, texto: 'Um dedo deitado, quase sempre o indicador, que aperta várias cordas na mesma casa. Permite levar a mesma forma para outros acordes.', veja: ['casa', 'capotraste'] },
    { id: 'capotraste', termo: 'Capotraste', outros: ['Capo'], so: CORDAS, texto: 'A peça que prende todas as cordas numa casa e sobe o som inteiro. A mão faz as formas fáceis e o som sai em outro tom.', veja: ['transpor', 'corda-solta'] },
    { id: 'dedilhado', termo: 'Dedilhado', so: ['violao', 'guitarra', 'teclado'], texto: 'Tocar as cordas uma a uma com os dedos, em vez de bater em todas. No teclado, a mesma palavra quer dizer qual dedo vai em cada tecla.', veja: ['arpejo', 'batida'] },
    { id: 'batida', termo: 'Batida', outros: ['Ritmo da mão direita'], so: ['violao'], texto: 'O desenho que a mão faz para cima e para baixo nas cordas para acompanhar a música.', veja: ['dedilhado', 'levada'] },
    { id: 'palhetada', termo: 'Palhetada', outros: ['Palheta'], so: ['violao', 'guitarra', 'baixo'], texto: 'O toque na corda com a palheta, aquela peça pequena de plástico. Alternada é uma para baixo e uma para cima.', veja: ['abafar'] },
    { id: 'abafar', termo: 'Abafar', outros: ['Palm mute'], formas: ['abafe', 'abafado', 'abafadas', 'abafa'], so: CORDAS, texto: 'Encostar a mão na corda para o som ficar curto ou sumir. Com o lado da mão perto da ponte da guitarra, chama-se palm mute.', veja: ['palhetada', 'pausa'] },
    { id: 'distorcao', termo: 'Distorção', outros: ['Drive'], so: ['guitarra'], texto: 'O efeito que suja e engrossa o som da guitarra. Acordes cheios embolam com ela; power chords, não.', veja: ['power-chord'] },
    { id: 'nota-de-passagem', termo: 'Nota de passagem', formas: ['notas de passagem', 'passagens', 'as de passagem'], so: ['baixo'], texto: 'Uma nota curta que liga duas notas importantes, andando pela escala.', som: { legenda: 'De Sol a Dó', passos: [[43], [45], [47], [48]] }, veja: ['escala', 'fundamental'] },
    { id: 'do-central', termo: 'Dó central', so: ['teclado'], texto: 'O Dó perto do meio do teclado. É o ponto de partida para achar as outras notas.', som: { legenda: 'Dó central', passos: [[60]] }, veja: ['oitava'] },
    { id: 'levada', termo: 'Levada', so: ['bateria'], texto: 'O ritmo que a bateria repete e que sustenta a música. A básica tem chimbal em colcheias, bumbo no 1 e no 3, caixa no 2 e no 4.', veja: ['bumbo', 'caixa', 'chimbal', 'groove'] },
    { id: 'bumbo', termo: 'Bumbo', texto: 'O tambor grande tocado com o pé. É o som grave da bateria, e o baixo costuma andar junto com ele.', veja: ['levada', 'caixa'] },
    { id: 'caixa', termo: 'Caixa', so: ['bateria', 'baixo'], texto: 'O tambor de som seco e estalado, tocado com a mão. Na levada básica marca o 2 e o 4.', veja: ['levada', 'bumbo'] },
    { id: 'chimbal', termo: 'Chimbal', outros: ['Hi-hat'], texto: 'Dois pratos pequenos, um sobre o outro, que abrem e fecham com o pé. É o relógio da bateria. Muita gente chama de contratempo.', veja: ['levada', 'colcheia'] },
    { id: 'prato-de-ataque', termo: 'Prato de ataque', outros: ['Crash'], formas: ['prato'], so: ['bateria'], texto: 'O prato de som aberto e longo que avisa a entrada de uma parte nova, quase sempre no tempo 1.', veja: ['virada'] },
    { id: 'virada', termo: 'Virada', so: ['bateria'], texto: 'A passagem que a bateria faz para ligar uma parte à outra. Só dá certo se o próximo tempo 1 chegar na hora.', veja: ['prato-de-ataque', 'levada'] },
  ]),
  ...doTema('voz', [
    { id: 'afinacao', termo: 'Afinação', outros: ['Afinar'], formas: ['afina', 'afine', 'afinado', 'desafinado', 'desafina'], texto: 'Acertar a altura exata da nota. O instrumento se afina antes de tocar; a voz se afina ouvindo, o tempo todo.', veja: ['grave-e-agudo'] },
    { id: 'melodia', termo: 'Melodia', texto: 'A linha de notas que a gente sai cantarolando. No louvor, é o que a congregação canta.', veja: ['segunda-voz', 'unissono'] },
    { id: 'segunda-voz', termo: 'Segunda voz', outros: ['Backing vocal', 'Dueto'], texto: 'Outra linha cantada junto com a melodia, em notas diferentes que combinam. A mais comum anda uma terça acima ou abaixo.', som: { legenda: 'A melodia sozinha e com a terça', passos: [[60], [62], [64], [60, 64], [62, 65], [64, 67]] }, veja: ['terca', 'melodia', 'naipes'] },
    { id: 'unissono', termo: 'Uníssono', texto: 'Todos cantando ou tocando a mesma nota. Homens e mulheres cantam em uníssono mesmo quando há uma oitava entre eles.', veja: ['melodia', 'segunda-voz', 'oitava'] },
    { id: 'extensao', termo: 'Extensão da voz', outros: ['Alcance'], texto: 'Da nota mais grave à mais aguda que a pessoa canta sem forçar. O app mede e usa isso para sugerir o tom.', veja: ['naipes', 'tom'] },
    { id: 'naipes', termo: 'Naipes', outros: ['Soprano', 'Contralto', 'Tenor'], texto: 'Os grupos de voz, da mais aguda à mais grave: soprano, contralto, tenor e baixo. Cada um canta a sua linha.', veja: ['segunda-voz', 'extensao'] },
    { id: 'voz-de-cabeca', termo: 'Voz de cabeça', outros: ['Falsete'], texto: 'O jeito mais leve de cantar as notas agudas, que parece vibrar na cabeça e não no peito. O falsete é parecido, com mais ar.', veja: ['extensao', 'aquecimento'] },
    { id: 'aquecimento', termo: 'Aquecimento', formas: ['aquecer'], so: ['voz'], texto: 'Exercícios leves antes de cantar, começando no meio da voz. Dor ou rouquidão é sinal para parar.', veja: ['extensao'] },
  ]),
  ...doTema('banda', [
    { id: 'estrofe', termo: 'Estrofe', outros: ['Verso'], texto: 'A parte que conta a história. A letra muda e a música se repete. A banda costuma tocar mais leve.', veja: ['refrao', 'ponte'] },
    { id: 'refrao', termo: 'Refrão', outros: ['Coro'], formas: ['refrões'], texto: 'A parte que volta igual e que todos cantam. A banda costuma tocar mais cheio, sem correr.', veja: ['estrofe', 'dinamica'] },
    { id: 'ponte', termo: 'Ponte', so: ['bateria', 'voz', 'teclado'], texto: 'Uma parte diferente, quase sempre depois do segundo refrão, que prepara a volta. No louvor, costuma se repetir e crescer.', veja: ['refrao', 'dinamica'] },
    { id: 'introducao', termo: 'Introdução', outros: ['Intro'], texto: 'O que a banda toca antes de alguém cantar. Mostra o tom, a velocidade e o clima.', veja: ['estrofe', 'riff'] },
    { id: 'riff', termo: 'Riff', texto: 'Uma frase curta que se repete e faz a gente reconhecer a música na hora.', veja: ['introducao'] },
    { id: 'dinamica', termo: 'Dinâmica', outros: ['Crescendo'], texto: 'O quanto se toca forte ou fraco. Crescer é ficar mais forte aos poucos, e não mais rápido.', veja: ['refrao', 'bpm'] },
    { id: 'fundo-musical', termo: 'Fundo musical', outros: ['Pad'], formas: ['fundo para a oração'], texto: 'Acordes longos e baixinhos que seguram o ambiente na oração ou na palavra. Pad é o som de teclado contínuo mais usado para isso.', veja: ['dinamica'] },
    { id: 'faixa-guia', termo: 'Faixa guia', outros: ['Trilha de apoio', 'VS'], texto: 'Uma gravação que toca nos fones ou nas caixas junto com a banda, com clique e avisos ou com instrumentos que faltam.', veja: ['metronomo'] },
    { id: 'ministracao', termo: 'Ministração', outros: ['Momento espontâneo'], texto: 'O momento em que quem lidera ora ou canta fora do roteiro. A banda repete poucos acordes e espera o sinal.', veja: ['fundo-musical', 'dinamica'] },
  ]),
];

const TODAS_AS_AULAS = TRILHAS.flatMap((t) => t.modulos.flatMap((m) => m.aulas.map(({ id, titulo }) => {
  const { teoria, dica } = buscarAula(id)!;
  return { id, titulo, instrumento: t.instrumento, texto: [titulo, ...teoria, dica].join('\n') };
})));

const semFormula = (p: string) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Só a palavra inteira: "tom" não está em "tomar". Letra com acento também conta como letra. */
const palavraInteira = ({ termo, outros = [], formas = [] }: Escrito, marcas = '') =>
  new RegExp(`(?<![\\p{L}\\d])(?:${[termo, ...outros, ...formas].map(semFormula).join('|')})s?(?![\\p{L}\\d])`, `iu${marcas}`);

function aulasQueUsam(e: Escrito): TermoDoDicionario['aulas'] {
  const { menos = [], so } = e;
  const palavra = palavraInteira(e);
  const semOutroSentido = (texto: string) => menos.reduce((t, m) => t.replaceAll(m, ''), texto);
  return TODAS_AS_AULAS.filter((a) => (!so || so.includes(a.instrumento)) && palavra.test(semOutroSentido(a.texto)))
    .map(({ id, titulo, instrumento }) => ({ id, titulo, instrumento }));
}

export const DICIONARIO: TermoDoDicionario[] = ESCRITOS.map((e) => {
  const { id, termo, tema, texto, outros = [], som = null, veja = [] } = e;
  return { id, termo, outros, tema, texto, som, veja, aulas: aulasQueUsam(e) };
});

/** A explicação com uma lacuna no lugar da própria palavra, para perguntar qual é. */
export function textoSemAPalavra(id: string): string {
  const e = ESCRITOS.find((t) => t.id === id)!;
  return e.texto.replace(palavraInteira(e, 'g'), '___');
}
