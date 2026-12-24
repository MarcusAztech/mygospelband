import { tr } from '@/lib/idioma';
import { NOTA_PARA_CONCLUIR, type AvaliacaoExercicio, type Exercicio, type MotivoContestacao } from '@mgb/contratos';

/*
 * O quanto o app confia na própria nota. Cabo MIDI e toque na tela chegam certos; pelo microfone o app pode errar,
 * e erra mais com som fraco ou sala barulhenta.
 */

type Entrada = AvaliacaoExercicio['entrada'];
type Confianca = AvaliacaoExercicio['confianca'];

/** `entrada` nula: a pessoa disse que fez (outro afinador), o app não avaliou. */
export type Avaliado = Omit<AvaliacaoExercicio, 'entrada'> & { entrada: Entrada | null };

/** Abaixo disto o instrumento mal passa do limite em que o app começa a ouvir. */
const PICO_FRACO = 0.02;
/** O som precisa ser ao menos tantas vezes mais alto que o fundo da sala. */
const FOLGA_DO_BARULHO = 3;
const TIPOS_DE_TECLA = ['notas', 'acorde', 'progressao', 'ritmo'];
const TIPOS_DE_CANTO = ['cantar', 'musica-canto'];

/** Volume ouvido durante o exercício. Guarda só números: o som não fica. */
export class MedidaDoSom {
  private volumes: number[] = [];
  quadro(volume: number) { this.volumes.push(volume); }
  zerar() { this.volumes = []; }
  /** Volume que só `parte` (0 a 1) dos quadros não passa. */
  nivel(parte: number) {
    const ordem = [...this.volumes].sort((a, b) => a - b);
    return ordem[Math.min(ordem.length - 1, Math.floor(ordem.length * parte))] ?? 0;
  }
}

/** Um exercício por vez usa o microfone, então basta uma medida. */
export const somDoExercicio = new MedidaDoSom();

export function confiancaDaNota(entrada: Entrada, tipo: Exercicio['tipo'], som: MedidaDoSom): Confianca {
  if (entrada !== 'microfone') return 'alta';
  const pico = som.nivel(0.95);
  if (pico < PICO_FRACO) return 'baixa';
  // A voz segurada não tem silêncio entre as notas, então o fundo da sala não dá para medir.
  if (!TIPOS_DE_CANTO.includes(tipo) && pico < som.nivel(0.2) * FOLGA_DO_BARULHO) return 'baixa';
  return 'media';
}

export function entradaDoAparelho(aparelho: string | undefined): Entrada | null {
  if (aparelho?.startsWith('midi:')) return 'midi';
  return aparelho === 'microfone' || aparelho === 'tela' ? aparelho : null;
}

/** Nas teclas, enquanto ninguém liga um teclado, quem toca é a tela. */
export const aparelhoInicial = (tipo: Exercicio['tipo']) => (TIPOS_DE_TECLA.includes(tipo) ? 'tela' : undefined);

export function avaliar(tipo: Exercicio['tipo'], nota: number, aparelho: string | undefined, som: MedidaDoSom): Avaliado {
  const entrada = entradaDoAparelho(aparelho);
  return { tipo, nota: Math.round(nota), entrada, confianca: entrada ? confiancaDaNota(entrada, tipo, som) : 'baixa', contestada: null };
}

/** Quem contesta passa com o mínimo, sem perder uma nota maior. */
export const notaQueVale = (a: Avaliado | null) => (a?.contestada ? Math.max(a.nota, NOTA_PARA_CONCLUIR) : a?.nota ?? null);

export const podeContestar = (a: Avaliado) => a.entrada !== null && a.nota < 100;

export const avaliacoesParaEnviar = (lista: (Avaliado | null | undefined)[]) =>
  lista.filter((a): a is AvaliacaoExercicio => !!a && a.entrada !== null);

/** Nestes exercícios o app só segue depois de ouvir a nota certa: se ele não ouve, a pessoa fica presa. */
export const esperaOuvir = (tipo: Exercicio['tipo'], aparelho: string | undefined) =>
  aparelho === 'microfone' && (tipo === 'cordas' || tipo === 'cifras');

export const naoMeOuviu = (tipo: Exercicio['tipo']): Avaliado =>
  ({ tipo, nota: 0, entrada: 'microfone', confianca: 'baixa', contestada: 'nao_ouviu' });

export const FRASE_CONFIANCA: Record<Confianca, string> = {
  alta: tr('Confiança alta'),
  media: tr('Confiança média: pelo microfone eu posso errar.'),
  baixa: tr('Confiança baixa: o som chegou fraco ou com barulho em volta. Chegue mais perto do instrumento.'),
};

export const MOTIVOS: { valor: MotivoContestacao; rotulo: string }[] = [
  { valor: 'nao_ouviu', rotulo: tr('Não me ouviu') },
  { valor: 'ouviu_errado', rotulo: tr('Ouviu a nota errada') },
  { valor: 'fora_do_tempo', rotulo: tr('Errou o meu tempo') },
  { valor: 'outro', rotulo: tr('Outro motivo') },
];
