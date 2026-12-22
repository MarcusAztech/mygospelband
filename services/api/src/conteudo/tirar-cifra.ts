import type { NivelOuvido, RodadaCifra, TrechoDeCifra } from '@mgb/contratos';
import { sorteio } from './ouvido.js';
import { lerTom, noTeclado } from './treino.js';

/*
 * Tirar a cifra de ouvido: ouvir acordes seguidos e escrever um por um.
 * Os caminhos são sequências comuns, escritas em graus para o treino e nunca copiadas de música. Sem banco: a mesma semente dá sempre a mesma rodada.
 */

/** Semitons acima da tônica. `baixo` só quando não é a fundamental. */
interface Grau { grau: string; raiz: number; menor?: boolean; baixo?: number }

const MAIOR = {
  I: { grau: 'I', raiz: 0 }, I3: { grau: 'I/III', raiz: 0, baixo: 4 }, II: { grau: 'IIm', raiz: 2, menor: true }, III: { grau: 'IIIm', raiz: 4, menor: true },
  IV: { grau: 'IV', raiz: 5 }, V: { grau: 'V', raiz: 7 }, V7: { grau: 'V/VII', raiz: 7, baixo: 11 }, VI: { grau: 'VIm', raiz: 9, menor: true },
} satisfies Record<string, Grau>;
const MENOR = {
  I: { grau: 'Im', raiz: 0, menor: true }, III: { grau: 'III', raiz: 3 }, IV: { grau: 'IVm', raiz: 5, menor: true }, Vm: { grau: 'Vm', raiz: 7, menor: true },
  V: { grau: 'V', raiz: 7 }, VI: { grau: 'VI', raiz: 8 }, VII: { grau: 'VII', raiz: 10 },
} satisfies Record<string, Grau>;

/** `acordes` são os botões da tela, o de casa primeiro; `caminhos` só usam os que estão neles. */
interface Paleta { graus: Record<string, Grau>; acordes: string; caminhos: string[] }
const PALETAS: Record<NivelOuvido, { maior: Paleta; menor: Paleta }> = {
  1: {
    maior: { graus: MAIOR, acordes: 'I IV V', caminhos: ['I IV V I', 'I V IV I', 'I IV I V', 'I V I IV', 'I IV V IV', 'I V IV V'] },
    menor: { graus: MENOR, acordes: 'I VI VII', caminhos: ['I VI VII I', 'I VII VI VII', 'I VII I VI', 'I VI I VII', 'I VII VI I', 'I VI VII VI'] },
  },
  2: {
    maior: { graus: MAIOR, acordes: 'I II IV V VI', caminhos: ['I V VI IV', 'VI IV I V', 'I VI IV V', 'I IV VI V', 'IV I V VI', 'I II IV V', 'I VI II V', 'IV V VI I'] },
    menor: { graus: MENOR, acordes: 'I III IV VI VII', caminhos: ['I VI III VII', 'I III VII IV', 'I IV VI VII', 'VI VII I III', 'I VII VI IV', 'I III VI VII'] },
  },
  3: {
    maior: { graus: MAIOR, acordes: 'I I3 II III IV V V7 VI', caminhos: [
      'I V7 VI IV II V', 'I I3 IV II V I', 'VI III IV I II V', 'IV I3 II V VI V', 'I III IV V VI IV', 'I V7 VI III IV V', 'VI V7 I I3 IV V'] },
    menor: { graus: MENOR, acordes: 'I III IV Vm V VI VII', caminhos: [
      'I Vm VI III IV V', 'I VII VI III IV V', 'I IV VII III VI V', 'VI VII I Vm IV V', 'I III VII IV VI V', 'I Vm VI IV V I'] },
  },
};
const TRECHOS: Record<NivelOuvido, number> = { 1: 4, 2: 4, 3: 3 };
const TONS_COMUNS = ['G', 'C', 'D', 'A', 'E', 'Em', 'Am'];

export interface TomDaMusica { musica: string | null; tom: string }

function montarTrecho(id: string, { musica, tom }: TomDaMusica, { graus, acordes }: Paleta, caminho: string): TrechoDeCifra {
  const { tonica, nomes } = lerTom(tom)!;
  const ordem = acordes.split(' ');
  return {
    id, tom, contexto: musica ? `No tom de ${tom}, o de "${musica}".` : `No tom de ${tom}.`,
    opcoes: ordem.map((chave) => {
      const { grau, raiz, menor = false, baixo } = graus[chave]!;
      const fundamental = (tonica + raiz) % 12;
      const grave = baixo === undefined ? fundamental : (tonica + baixo) % 12;
      const nome = `${nomes[fundamental]}${menor ? 'm' : ''}`;
      return { nome: baixo === undefined ? nome : `${nome}/${nomes[grave]}`, grau, notas: [43 + ((grave - 43) % 12 + 12) % 12, ...noTeclado({ nome, raiz: fundamental, menor }).notas] };
    }),
    certos: caminho.split(' ').map((c) => ordem.indexOf(c)),
  };
}

/** Reveza os tons das músicas; sem música com tom, usa tons comuns. */
export function montarRodadaDeCifra(musicas: TomDaMusica[], semente: number, nivel: NivelOuvido): RodadaCifra {
  const embaralhar = sorteio(semente);
  const servem = musicas.filter((m) => lerTom(m.tom));
  const tons = embaralhar(servem.length ? servem : TONS_COMUNS.map((tom) => ({ musica: null, tom })));
  const { maior, menor } = PALETAS[nivel];
  const [nosMaiores, nosMenores] = [embaralhar(maior.caminhos), embaralhar(menor.caminhos)];
  return {
    nivel,
    trechos: Array.from({ length: TRECHOS[nivel] }, (_, i) => {
      const doTom = tons[i % tons.length]!;
      const ehMenor = lerTom(doTom.tom)!.menor;
      return montarTrecho(String(i + 1), doTom, ehMenor ? menor : maior, (ehMenor ? nosMenores : nosMaiores)[i]!);
    }),
  };
}
