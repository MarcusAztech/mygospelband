import { type Batida, type CompassoBatida, compassoDaBatida, type InstrumentoBatida, type InstrumentoEnsino } from '@mgb/contratos';
import { levada } from './bateria.js';
import { golpesDeMao } from './cordas.js';

/**
 * Batidas e levadas para escolher pela música. Semicolcheia só até 80 por minuto: mais rápido, a folga de cada
 * golpe (150 ms) já alcança o vizinho. Batida nova entra no fim do seu compasso, da mais simples para a mais cheia.
 */

type Dados = Pick<Batida, 'nome' | 'quando' | 'bpmDe' | 'bpmAte'>;
const POR_TEMPO: Record<CompassoBatida, number> = { '4/4': 2, '3/4': 2, '6/8': 3 };

const bateria = (id: string, compasso: CompassoBatida, desenho: string, dados: Dados, porTempo = POR_TEMPO[compasso]): Batida =>
  ({ id: `bateria-${id}`, instrumentos: ['bateria'], compasso, ...dados, ...levada([desenho], porTempo) });
/** Três compassos de levada, o primeiro com o prato da volta, e a virada no quarto. */
const virada = (id: string, compasso: CompassoBatida, [volta, desenho, fim]: [string, string, string], dados: Dados, porTempo = POR_TEMPO[compasso]): Batida =>
  ({ id: `bateria-virada-${id}`, instrumentos: ['bateria'], compasso, ...dados, ...levada([volta, desenho, desenho, fim], porTempo) });
/** "B" para baixo, "C" para cima, "." não toca. */
const mao = (instrumentos: InstrumentoBatida[]) => (id: string, compasso: CompassoBatida, desenho: string, dados: Dados, porTempo = POR_TEMPO[compasso]): Batida =>
  ({ id, instrumentos, compasso, ...dados, ...golpesDeMao(desenho, 1, porTempo) });
const cordas = mao(['violao', 'guitarra']);
const guitarra = mao(['guitarra']);
const baixo = mao(['baixo']);

export const BATIDAS: Batida[] = [
  bateria('basica', '4/4', 'HB H HC H HB H HC H', { nome: 'Básica', quando: 'Bumbo no 1 e no 3, caixa no 2 e no 4. Na dúvida, comece por ela.', bpmDe: 50, bpmAte: 140 }),
  bateria('meio-tempo', '4/4', 'HB H H H HC H H H', { nome: 'Meio tempo', quando: 'Bumbo no 1 e caixa só no 3. Deixa a música larga e abre espaço para a voz.', bpmDe: 50, bpmAte: 150 }),
  bateria('bumbo-dobrado', '4/4', 'HB H HC H HB HB HC H', { nome: 'Bumbo dobrado no 3', quando: 'Dois bumbos seguidos no 3. Anda mais que a básica sem encher demais.', bpmDe: 60, bpmAte: 130 }),
  bateria('bumbo-empurra', '4/4', 'HB H HC HB H HB HC H', { nome: 'Bumbo que empurra', quando: 'O bumbo cai no "e" do 2 e no "e" do 3. Boa para refrão com movimento; combine com o baixo.', bpmDe: 70, bpmAte: 125 }),
  bateria('quatro-no-chao', '4/4', 'HB H HBC H HB H HBC H', { nome: 'Bumbo em todo tempo', quando: 'Para música animada, com a igreja batendo palma.', bpmDe: 95, bpmAte: 145 }),
  bateria('prato', '4/4', 'PB . PC . PB . PC .', { nome: 'Aberta, no prato', quando: 'A mão sai do chimbal e vai para o prato, uma vez por tempo. Para o refrão mais forte.', bpmDe: 60, bpmAte: 150 }),
  bateria('chimbal-fino', '4/4', 'HB H H H HC H H H HB H H H HC H H H', { nome: 'Chimbal quatro por tempo', quando: 'Para música lenta que precisa andar. Toque o chimbal bem leve.', bpmDe: 50, bpmAte: 72 }, 4),
  virada('caixa', '4/4', ['PB H HC H HB H HC H', 'HB H HC H HB H HC H', 'HB H HC H C C C C'],
    { nome: 'Com virada de caixa', quando: 'Três compassos da básica e, no quarto, quatro toques de caixa no 3 e no 4. O prato marca a volta no 1.', bpmDe: 50, bpmAte: 130 }),
  virada('de-tres', '4/4', ['PB H HC H HB H HC H', 'HB H HC H HB H HC H', 'B C C B C C B C'],
    { nome: 'Com virada de três em três', quando: 'No quarto compasso, bumbo e duas caixas, em grupos de três. Conte "1 e 2 e" sem parar, porque os grupos passam por cima do tempo.', bpmDe: 50, bpmAte: 110 }),
  virada('quatro-por-tempo', '4/4', ['PB . H . HC . H . HB . H . HC . H .', 'HB . H . HC . H . HB . H . HC . H .', 'HB . H . HC . H . C C C C C C C C'],
    { nome: 'Com virada de quatro por tempo', quando: 'No quarto compasso, oito toques de caixa no 3 e no 4. Para música lenta que vai crescer.', bpmDe: 50, bpmAte: 72 }, 4),
  bateria('tres-simples', '3/4', 'HB . HC . HC .', { nome: 'Três simples', quando: 'Bumbo no 1, caixa no 2 e no 3. Leve, para acompanhar a congregação.', bpmDe: 60, bpmAte: 150 }),
  bateria('tres-colcheias', '3/4', 'HB H H H HC H', { nome: 'Três com chimbal cheio', quando: 'Caixa só no 3. Fica menos parecido com valsa e mais com louvor lento.', bpmDe: 60, bpmAte: 130 }),
  virada('no-tres', '3/4', ['PB . HC . HC .', 'HB . HC . HC .', 'HB . C C C C'],
    { nome: 'Três com virada', quando: 'Três compassos simples e, no quarto, quatro toques de caixa no 2 e no 3.', bpmDe: 60, bpmAte: 130 }),
  bateria('seis-basica', '6/8', 'HB H H HC H H', { nome: 'Seis por oito básica', quando: 'Bumbo no 1 e caixa no 4, contando até seis.', bpmDe: 40, bpmAte: 80 }),
  bateria('seis-passagem', '6/8', 'HB H H HC H HB', { nome: 'Seis com bumbo no 6', quando: 'O bumbo do 6 puxa para o compasso seguinte. Use quando a música cresce.', bpmDe: 40, bpmAte: 75 }),
  virada('no-seis', '6/8', ['PB H H HC H H', 'HB H H HC H H', 'HB H H C C C'],
    { nome: 'Seis com virada', quando: 'No quarto compasso, três toques de caixa no 4, no 5 e no 6. São três, não quatro.', bpmDe: 40, bpmAte: 75 }),

  cordas('mao-uma-por-tempo', '4/4', 'B.B.B.B.', { nome: 'Uma por tempo', quando: 'Para começar a música, para quem ainda troca de acorde devagar ou quando a banda está cheia.', bpmDe: 50, bpmAte: 150 }),
  cordas('mao-meio-cheia', '4/4', 'B.B.BCBC', { nome: 'Cheia só no fim', quando: 'Calma no 1 e no 2, movimento no 3 e no 4. Boa para o verso.', bpmDe: 60, bpmAte: 130 }),
  cordas('mao-louvor', '4/4', 'B.BC.CBC', { nome: 'Passa por cima do 3', quando: 'A mão desce no 3 sem encostar nas cordas. Serve do verso ao refrão.', bpmDe: 65, bpmAte: 130 }),
  cordas('mao-lenta', '4/4', 'B...B.BCB...B.BC', { nome: 'Lenta com quatro por tempo', quando: 'Para música lenta: o fim de cada par de tempos ganha uma batida a mais.', bpmDe: 50, bpmAte: 72 }, 4),
  guitarra('mao-deixar-soar', '4/4', 'B.......', { nome: 'Deixar soar', quando: 'Um acorde por compasso, soando até o fim. Para quando já há violão e teclado.', bpmDe: 50, bpmAte: 150 }),
  guitarra('mao-abafada', '4/4', 'BBBBBBBB', { nome: 'Colcheias abafadas', quando: 'Todas para baixo, com a mão encostada perto da ponte. Segura a energia antes do refrão.', bpmDe: 70, bpmAte: 140 }),
  cordas('mao-tres-simples', '3/4', 'B.B.B.', { nome: 'Três simples', quando: 'Uma por tempo, a primeira um pouco mais forte.', bpmDe: 60, bpmAte: 150 }),
  cordas('mao-tres-cheia', '3/4', 'B.BCBC', { nome: 'Três cheia', quando: 'Respira no 1 e enche no 2 e no 3.', bpmDe: 60, bpmAte: 130 }),
  cordas('mao-seis-aberta', '6/8', 'B..B..', { nome: 'Seis aberta', quando: 'Só no 1 e no 4. Deixe o acorde soar entre uma e outra.', bpmDe: 40, bpmAte: 80 }),
  cordas('mao-seis-cheia', '6/8', 'B.BCBC', { nome: 'Seis cheia', quando: 'Falta só a batida do 2. Para o refrão ou para tocar sem banda.', bpmDe: 40, bpmAte: 75 }),

  baixo('baixo-um-e-tres', '4/4', 'B...B...', { nome: 'No 1 e no 3', quando: 'Junto com o bumbo da levada básica. Segure a nota até a próxima.', bpmDe: 50, bpmAte: 150 }),
  baixo('baixo-uma-por-tempo', '4/4', 'B.B.B.B.', { nome: 'Uma por tempo', quando: 'Firme e fácil de acompanhar. Combina com o bumbo em todo tempo.', bpmDe: 60, bpmAte: 150 }),
  baixo('baixo-dobrado', '4/4', 'B...BB..', { nome: 'Dobrado no 3', quando: 'Faz o mesmo desenho do bumbo dobrado.', bpmDe: 60, bpmAte: 130 }),
  baixo('baixo-empurra', '4/4', 'B..B.B..', { nome: 'Que empurra', quando: 'Faz o mesmo desenho do bumbo que empurra. Treine com o baterista.', bpmDe: 70, bpmAte: 125 }),
  baixo('baixo-colcheias', '4/4', 'BBBBBBBB', { nome: 'Colcheias', quando: 'Oito notas iguais por compasso, para o refrão andar.', bpmDe: 70, bpmAte: 140 }),
  baixo('baixo-tres-um', '3/4', 'B.....', { nome: 'Só no 1', quando: 'Uma nota longa por compasso, no 3/4 mais calmo.', bpmDe: 60, bpmAte: 150 }),
  baixo('baixo-tres-dois', '3/4', 'B...B.', { nome: 'No 1 e no 3', quando: 'O 3 chama o compasso seguinte.', bpmDe: 60, bpmAte: 140 }),
  baixo('baixo-seis-aberta', '6/8', 'B..B..', { nome: 'No 1 e no 4', quando: 'Uma nota longa em cada metade do compasso.', bpmDe: 40, bpmAte: 80 }),
  baixo('baixo-seis-passagem', '6/8', 'B..B.B', { nome: 'Com a nota do 6', quando: 'O 6 puxa para o compasso seguinte. Combina com o bumbo no 6.', bpmDe: 40, bpmAte: 75 }),
];

/** Andamento para começar quando nenhuma música diz qual. */
export const BPM_COMUM: Record<CompassoBatida, number> = { '4/4': 72, '3/4': 80, '6/8': 56 };

/** A batida pedida, se ela é do instrumento e serve para o compasso e o andamento da música. */
export function batidaQueServe(id: string, instrumento: InstrumentoEnsino, { bpm, compasso }: { bpm: number | null; compasso: string | null }): Batida | null {
  const c = compassoDaBatida(compasso);
  return BATIDAS.find((b) => b.id === id && b.compasso === c && b.instrumentos.some((i) => i === instrumento)
    && bpm !== null && bpm >= b.bpmDe && bpm <= b.bpmAte) ?? null;
}

/** Repete o desenho por tantos tempos; o que passar do fim fica de fora. */
export function repetirBatida({ tempos, golpes }: Batida, total: number): Batida['golpes'] {
  return Array.from({ length: Math.ceil(total / tempos) }, (_, v) => golpes.map((g) => ({ ...g, tempo: v * tempos + g.tempo }))).flat()
    .filter((g) => g.tempo < total);
}
