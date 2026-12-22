import type { Aquecimento, ExtensaoVoz, PassoDoAquecimento, VozDoAquecimento } from '@mgb/contratos';

/** Para quem ainda não mediu a voz: uma faixa que quase todo mundo alcança. */
export const FAIXA_COMUM: Record<VozDoAquecimento, ExtensaoVoz> = { grave: { grave: 45, aguda: 62 }, aguda: { grave: 57, aguda: 74 } };

/** Aquecer não é lugar de forçar: sobra isto nas pontas, sempre que a voz deixar. */
const FOLGA_GRAVE = 2, FOLGA_AGUDO = 3;
/** Quantas vezes o desenho sobe antes de voltar ao começo. */
const SUBIDAS = 4;

type Modelo = Omit<PassoDoAquecimento, 'bases'> & { /** Semitons de uma subida para a outra, no máximo. */ salto: 1 | 2; ate: 'meio' | 'agudo' };

/** Do mais leve ao mais exigente. */
const MODELOS: Modelo[] = [
  {
    id: 'boca-fechada', nome: 'Boca fechada', como: 'Cante "mmm" de boca fechada, bem baixinho. É para sentir o rosto vibrar, não a garganta.',
    silabas: ['mmm', 'mmm', 'mmm', 'mmm', 'mmm'], desenho: [0, 2, 4, 2, 0], segundosPorNota: 0.55, salto: 1, ate: 'meio',
  },
  {
    id: 'labios', nome: 'Lábios vibrando', como: 'Solte os lábios e vibre, como quem imita um motor. Se não sair, cante "vvv".',
    silabas: ['brr', 'brr', 'brr', 'brr', 'brr'], desenho: [0, 4, 7, 4, 0], segundosPorNota: 0.5, salto: 1, ate: 'meio',
  },
  {
    id: 'vogais', nome: 'Vogais na mesma nota', como: 'Uma nota só. Troque a vogal sem mexer na altura nem no volume.',
    silabas: ['mi', 'mê', 'má', 'mô', 'mu'], desenho: [0, 0, 0, 0, 0], segundosPorNota: 0.6, salto: 2, ate: 'meio',
  },
  {
    id: 'arpejo', nome: 'Arpejo de uma oitava', como: 'Agora sobe mais. Abra a boca no agudo e desça sem despencar. Se apertar, pule.',
    silabas: ['vi', 'vi', 'vi', 'vá', 'vá', 'vá', 'vá'], desenho: [0, 4, 7, 12, 7, 4, 0], segundosPorNota: 0.45, salto: 1, ate: 'agudo',
  },
];

/** Por onde o desenho passa: sobe e volta para onde começou. Vazio se ele não cabe na voz. */
function basesDe({ desenho, salto, ate }: Modelo, { grave, aguda }: ExtensaoVoz): number[] {
  const altura = Math.max(...desenho);
  const folgada = { menor: grave + FOLGA_GRAVE, maior: aguda - FOLGA_AGUDO - altura };
  const { menor, maior } = folgada.menor <= folgada.maior ? folgada : { menor: grave, maior: aguda - altura };
  const espaco = maior - menor;
  if (espaco < 0) return [];
  const passo = Math.max(1, Math.min(salto, Math.floor(espaco / (SUBIDAS - 1))));
  const vezes = Math.min(SUBIDAS, espaco + 1);
  const sobra = espaco - passo * (vezes - 1);
  const primeira = menor + (ate === 'agudo' ? sobra : Math.floor(sobra / 2));
  return [...Array.from({ length: vezes }, (_, i) => primeira + i * passo), primeira];
}

export function aquecimento(faixa: ExtensaoVoz, medida: boolean): Aquecimento {
  return {
    medida, faixa,
    passos: MODELOS.flatMap((m) => {
      const bases = basesDe(m, faixa);
      const { salto: _s, ate: _a, ...passo } = m;
      return bases.length ? [{ ...passo, bases }] : [];
    }),
  };
}
