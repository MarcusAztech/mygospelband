import { tr } from '@/lib/idioma';
import type { AulaAberta, CompassoBatida } from '@mgb/contratos';
import type { Href } from 'expo-router';
import { lerAcorde } from '../musicas/acorde';
import type { JeitoDoTeclado } from './acompanhar-no-teclado';
import type { FormaDaGuitarra, JeitoDaGuitarra } from './guitarra-nos-acordes';
import { type ParteDaBanda, TEMPOS } from './improviso';
import type { EstiloDaLinha } from './linha-de-baixo';
import type { TamanhoDaVirada } from './viradas';
import type { JeitoDoViolao } from './violao-nos-acordes';

/** Para continuar depois da aula, sem nota: a ferramenta que combina com o que ela ensinou. */
export interface FerramentaDaAula { titulo: string; motivo: string; rota: Href }

const AFINADOR: FerramentaDaAula = { titulo: tr('Abrir o afinador'), motivo: tr('Use sempre antes de tocar: ele fica na Escola, em Ferramentas.'), rota: '/ferramentas' };
const respirar = (motivo: string): FerramentaDaAula => ({ titulo: tr('Respirar para cantar'), motivo, rota: '/respirar' });
const verVoz = (motivo: string): FerramentaDaAula => ({ titulo: tr('Ver a minha voz'), motivo, rota: '/ver-voz' });
const maos = (exercicio: string, motivo: string): FerramentaDaAula => ({ titulo: tr('Exercício de mão'), motivo, rota: { pathname: '/maos', params: { exercicio } } });
const viradas = (compasso: CompassoBatida, tamanho: TamanhoDaVirada, motivo: string): FerramentaDaAula => ({
  titulo: tr('Ver outras viradas'), motivo, rota: { pathname: '/viradas', params: { compasso, tamanho } },
});
const linha = (acordes: string, estilo: EstiloDaLinha, motivo: string): FerramentaDaAula => ({ titulo: tr('Montar uma linha de baixo'), motivo, rota: { pathname: '/linha-de-baixo', params: { acordes, estilo } } });
const duasMaos = (acordes: string, jeito: JeitoDoTeclado, motivo: string): FerramentaDaAula => ({
  titulo: tr('Ver as duas mãos em outros acordes'), motivo, rota: { pathname: '/acompanhar-no-teclado', params: { acordes, jeito } },
});
const apoio = (acordes: string, motivo: string): FerramentaDaAula => ({ titulo: tr('Ver três vozes para uns acordes'), motivo, rota: { pathname: '/vozes-de-apoio', params: { acordes } } });
const guitarra = (acordes: string, forma: FormaDaGuitarra, jeito: JeitoDaGuitarra, motivo: string): FerramentaDaAula => ({
  titulo: tr('Ver a guitarra em outros acordes'), motivo, rota: { pathname: '/guitarra-nos-acordes', params: { acordes, forma, jeito } },
});
const violao = (acordes: string, jeito: JeitoDoViolao, motivo: string, mais: { compasso?: CompassoBatida; capo?: 'sim' } = {}): FerramentaDaAula => ({
  titulo: tr('Ver o violão em outros acordes'), motivo, rota: { pathname: '/violao-nos-acordes', params: { acordes, jeito, ...mais } },
});
const musicaInteira = (partes: string, motivo: string): FerramentaDaAula => ({ titulo: tr('Tocar a música inteira'), motivo, rota: { pathname: '/bateria-na-musica', params: { partes } } });
const emPartes = (partes: string, motivo: string, fora?: ParteDaBanda): FerramentaDaAula => ({ titulo: tr('Tocar a música inteira'), motivo, rota: { pathname: '/musica-em-partes', params: { partes, ...(fora && { fora }) } } });
const VERSO_E_REFRAO = 'Verso~4~calma~auto~Em C G D|Refrão~4~cheia~auto~G D Em C';
const SOBE_NO_FIM = 'Refrão~8~comum~auto~G D Em C G D Em E7|Refrão~8~cheia~auto~A E F#m D';
const SUBIR = tr('A banda toca o refrão em Sol, sobe pelo E7 e repete em Lá.');
type ComDedos = 'teclado' | 'violao' | 'guitarra' | 'baixo';
const dedos = (instrumento: ComDedos, exercicio: string, motivo: string, mao?: 'E'): FerramentaDaAula => ({
  titulo: tr('Exercício de dedo'), motivo, rota: { pathname: '/dedos', params: { instrumento, exercicio, ...(mao && { mao }) } },
});

const SEM: Record<ParteDaBanda, string> = { bateria: 'sem a bateria', baixo: 'sem o baixo', acordes: tr('sem os acordes') };
const semVoce = (fora: ParteDaBanda, acordes: string, tempo: object = {}): FerramentaDaAula => ({
  titulo: tr('Tocar com a banda'), motivo: tr('A banda toca {0} {1}: essa parte é sua.', acordes, SEM[fora]), rota: { pathname: '/acordes', params: { modo: 'tocar', acordes, ...tempo, fora } },
});

/** Aula sem linha aqui, e sem acordes para a banda, não oferece nada. */
const POR_AULA: Record<string, FerramentaDaAula> = {
  'violao-1-1': AFINADOR, 'guitarra-1-1': AFINADOR, 'baixo-1-1': AFINADOR,
  'voz-1-1': respirar(tr('A nota firme vem do ar que sai por igual.')),
  'voz-1-2': verVoz(tr('A linha mostra se cada nota chegou no lugar.')),
  'voz-3-1': verVoz(tr('A linha mostra se a sua nota fica parada.')),
  'voz-6-1': verVoz(tr('Meio tom ou um tom: na linha dá para ver a diferença.')),
  'voz-5-3': emPartes(SOBE_NO_FIM, SUBIR),
  'voz-5-1': apoio('C G Am F', tr('Troque os acordes pelos da sua música e veja a nota de cada voz.')),
  'voz-6-4': apoio('C F G C', tr('As três vozes em outros acordes, com a banda junto.')),
  'voz-7-4': apoio('G D Em C', tr('Tire a sua voz e cante com as outras duas.')),
  'voz-4-3': respirar(tr('Frase comprida pede ar até o fim.')),
  'voz-5-4': respirar(tr('Segurar o fim da frase é questão de fôlego.')),
  'teclado-1-2': dedos('teclado', 'cinco', tr('As mesmas cinco notas, com o andamento que você escolher.')),
  'teclado-1-3': dedos('teclado', 'saltando', tr('Dedos que se mexem sozinhos deixam a escala mais limpa.')),
  'teclado-1-4': dedos('teclado', 'cinco', tr('A mão esquerda costuma ser a mais lenta: treine só ela.'), 'E'),
  'teclado-2-1': dedos('teclado', 'abrindo', tr('Abrir a mão com calma ajuda a chegar no acorde.')),
  'teclado-2-4': duasMaos('C F G Am', 'segurar', tr('Veja a ordem das notas que faz a mão andar menos, com a banda junto.')),
  'teclado-2-5': duasMaos('C G Am F', 'vai-e-vem', tr('As mesmas mãos, agora uma respondendo à outra e com a banda.')),
  'teclado-4-6': duasMaos('G D Em C', 'quebrado', tr('Outro fundo para a oração: uma nota por vez, sem pressa.')),
  'violao-1-3': dedos('violao', 'um-por-casa', tr('Um dedo em cada casa: o costume que facilita todo o resto.')),
  'violao-3-3': violao('G D Em C', 'batida', tr('A mesma batida nos acordes da sua música, com a banda junto.')),
  'violao-3-4': violao('G D Em C', 'batida', tr('O balanço do 6/8 nos acordes da sua música.'), { compasso: '6/8' }),
  'violao-4-4': violao(tr('Ab Eb Fm Db'), 'batida', tr('Escreva acordes difíceis e veja se um capotraste resolve.'), { capo: 'sim' }),
  'violao-4-5': violao('Em C G D', 'dedilhado', tr('O dedilhado em outros acordes, sem parar e com a banda.')),
  'violao-5-3': emPartes(SOBE_NO_FIM, SUBIR, 'acordes'),
  'violao-5-4': emPartes(VERSO_E_REFRAO, tr('A banda faz a estrofe calma e o refrão cheio. Os acordes são seus.'), 'acordes'),
  'teclado-5-3': emPartes(SOBE_NO_FIM, SUBIR, 'acordes'),
  'teclado-5-4': emPartes(VERSO_E_REFRAO, tr('A banda faz a estrofe calma e o refrão cheio. Os acordes são seus.'), 'acordes'),
  'guitarra-5-4': emPartes(VERSO_E_REFRAO, tr('A banda faz a estrofe calma e o refrão cheio. Os acordes são seus.'), 'acordes'),
  'violao-4-6': violao('G C D G', 'batida', tr('O 3/4 nos acordes da sua música.'), { compasso: '3/4' }),
  'guitarra-1-2': dedos('guitarra', 'um-por-casa', tr('Palheta para baixo e para cima, agora com a outra mão junto.')),
  'guitarra-1-3': dedos('guitarra', 'pulando', tr('Solte cada dedo para andar pelas casas sem olhar.')),
  'guitarra-2-2': guitarra('G C D Em', 'power', 'segurar', tr('A mesma forma nos acordes da sua música, com a banda junto.')),
  'guitarra-3-1': guitarra('Em C G D', 'power', 'colcheias', tr('As colcheias em outros acordes, no andamento que você escolher.')),
  'guitarra-4-1': guitarra('C G Am F', 'pequenos', 'segurar', tr('Troque os acordes pelos da sua música e veja a forma mais perto.')),
  'guitarra-4-2': guitarra('G D Em C', 'pequenos', 'quebrado', tr('Uma nota por vez em outros acordes, com a banda junto.')),
  'guitarra-3-2': dedos('guitarra', 'fracos', tr('A pentatônica pede força no anelar e no mindinho.')),
  'guitarra-4-3': dedos('guitarra', 'aranha', tr('Trocar de corda sem parar é o que faz a escala andar.')),
  'baixo-1-2': dedos('baixo', 'um-por-casa', tr('Os dois dedos da mão que toca, agora com a outra junto.')),
  'baixo-3-2': dedos('baixo', 'fracos', tr('Nota de passagem pede anelar e mindinho prontos.')),
  'baixo-3-3': dedos('baixo', 'pulando', tr('Solte cada dedo para a escala sair sem esforço.')),
  // As aulas de baixo só têm notas: os acordes que elas ensinam a ler vão aqui.
  'baixo-2-1': semVoce('baixo', 'Em C G D'), 'baixo-4-1': semVoce('baixo', 'G D/F# Em C G/B Am'), 'baixo-5-1': emPartes(SOBE_NO_FIM, SUBIR, 'baixo'),
  'baixo-5-4': emPartes(VERSO_E_REFRAO, tr('A banda faz a estrofe calma e o refrão cheio. O baixo é seu.'), 'baixo'),
  'baixo-2-2': linha('C G Am F', 'oitava', tr('A mesma forma em outros acordes, com a banda junto.')), 'baixo-4-3': linha('G C D G', 'passagem', tr('Veja a nota que leva a cada acorde e troque os acordes pelos da sua música.')),
  'baixo-7-1': semVoce('baixo', 'Am F C G'), 'baixo-7-3': semVoce('baixo', 'Am F E'),
  'bateria-3-2': viradas('4/4', 'media', tr('Do mesmo tamanho desta, para ouvir e tocar junto sem parar.')),
  'bateria-3-3': musicaInteira('Verso~4|Refrão~4', tr('Monte as partes da sua música e toque do começo ao fim.')),
  'bateria-5-1': musicaInteira('Verso~8|Pré-refrão~4|Refrão~8', tr('Veja a bateria encher e esvaziar de uma parte para a outra.')),
  'bateria-4-6': viradas('6/8', 'media', tr('Do mesmo tamanho desta, para ouvir e tocar junto sem parar.')),
  'bateria-7-4': viradas('6/8', 'inteira', tr('Para variar a chegada no refrão.')),
  'bateria-5-4': maos('duplo', tr('Ganhe controle nas duas mãos para a virada sair limpa.')),
  'bateria-6-2': maos('simples', tr('Mãos alternadas e iguais são a base deste chimbal.')),
  'bateria-6-4': maos('acento-que-anda', tr('Ponha o toque forte onde quiser dentro da semicolcheia.')),
  'bateria-7-2': maos('paradiddle-diddle', tr('Seis toques por tempo, como no 6/8.')),
};

const MINIMO_DE_ACORDES = 3;

/** Os acordes do último exercício que tenha uma sequência de verdade. */
function bandaDaAula(exercicios: AulaAberta['exercicios']): FerramentaDaAula | null {
  for (const e of [...exercicios].reverse()) {
    if (e.tipo !== 'progressao' && e.tipo !== 'cifras' && e.tipo !== 'acompanhar') continue;
    const seguidos = e.acordes.map((a) => a.nome).filter((nome, i, todos) => nome !== todos[i - 1]);
    // A banda dá a volta sozinha: o primeiro de novo no fim soaria dobrado.
    if (seguidos.length > 1 && seguidos.at(-1) === seguidos[0]) seguidos.pop();
    const lidos = seguidos.map(lerAcorde);
    if (lidos.some((l) => !l) || new Set(lidos.map((l) => l!.raiz)).size < MINIMO_DE_ACORDES) continue;
    const tempo = e.tipo === 'acompanhar' ? { bpm: String(e.bpm), ...(e.compasso && { compasso: e.compasso }) } : {};
    return {
      titulo: tr('Tocar com a banda'), motivo: tr('Os acordes desta aula, com bateria e baixo, quantas voltas quiser: {0}.', seguidos.join(' ')),
      rota: { pathname: '/acordes', params: { modo: 'tocar', acordes: seguidos.join(' '), ...tempo } },
    };
  }
  return null;
}

const SEQUENCIA_COMUM = 'G D Em C';

/** Aula de levada ou de batida: a banda no andamento dela, sem o instrumento da pessoa. No primeiro módulo ainda é cedo. */
function bandaSemVoce(id: string, exercicios: AulaAberta['exercicios']): FerramentaDaAula | null {
  const [instrumento, modulo] = id.split('-');
  const e = exercicios.at(-1);
  if (modulo === '1' || (e?.tipo !== 'levada' && e?.tipo !== 'batida') || (e.compasso && !(e.compasso in TEMPOS))) return null;
  return semVoce(e.tipo === 'levada' ? 'bateria' : instrumento === 'baixo' ? 'baixo' : 'acordes', SEQUENCIA_COMUM, { bpm: String(e.bpm), ...(e.compasso && { compasso: e.compasso }) });
}

export const ferramentaDaAula = ({ id, exercicios }: Pick<AulaAberta, 'id' | 'exercicios'>): FerramentaDaAula | null =>
  POR_AULA[id] ?? bandaDaAula(exercicios) ?? bandaSemVoce(id, exercicios);
