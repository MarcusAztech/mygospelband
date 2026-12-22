import { type NivelOuvido, type PerguntaTom, type RodadaTom, transporAcorde } from '@mgb/contratos';
import { classeDe, grausDoTom } from './graus.js';
import { sorteio } from './ouvido.js';

/*
 * Treino de mudar de tom de cabeça: a cifra está num tom e o culto pede outro.
 * Cada nível abre os tons, a distância e os acordes. A certa é sempre o mesmo grau no tom de chegada.
 */

/** Acordes de uma música do culto, no tom do culto. */
export interface MusicaParaMudar { titulo: string; tom: string; acordes: string[] }

const FACEIS = ['C', 'D', 'E', 'G', 'A'];
const NORMAIS = [...FACEIS, 'F', 'Bb'];
const NIVEIS: Record<NivelOuvido, { tons: string[]; distancias: number[]; graus: number[]; enfeites: boolean }> = {
  1: { tons: FACEIS, distancias: [2], graus: [1, 4, 5, 6], enfeites: false },
  2: { tons: NORMAIS, distancias: [1, 2, 3], graus: [1, 2, 3, 4, 5, 6], enfeites: false },
  3: { tons: [...NORMAIS, 'B', 'Eb', 'Ab', 'Em', 'Am', 'Dm', 'Bm', 'F#m', 'Gm', 'Cm'], distancias: [1, 2, 3, 4, 5], graus: [1, 2, 3, 4, 5, 6], enfeites: true },
};
/** Formas abertas do violão, as que fazem valer o capotraste. */
const FORMAS = [...FACEIS, 'Em', 'Am', 'Dm'];
const CASA_MAXIMA = { 1: 5, 2: 7, 3: 7 } satisfies Record<NivelOuvido, number>;
const COM_CAPO = ['mudar', 'mudar', 'casa', 'mudar', 'soar', 'mudar', 'casa', 'mudar'] as const;
const SEM_CAPO = COM_CAPO.map(() => 'mudar' as const);
const DA_IGREJA = 3;

const SIMPLES = /^[A-G][#b]?m?$/;
const COM_ENFEITE = /^[A-G][#b]?(m|7M|maj7|m7|7|sus4|sus2|add9)?(\/[A-G][#b]?)?$/;
const resto12 = (n: number) => ((n % 12) + 12) % 12;
const menor = (tom: string) => tom.endsWith('m');

interface Par { de: string; para: string; semitons: number }
type Pergunta = Omit<PerguntaTom, 'id' | 'opcoes' | 'certa'>;

/** De um tom para outro do mesmo modo, pelo caminho mais curto. */
const pares = (de: string[], para: string[], serve: (semitons: number) => boolean): Par[] => de.flatMap((d) => para.flatMap((p) => {
  const semitons = resto12(classeDe(p) - classeDe(d) + 5) - 5;
  return menor(d) === menor(p) && serve(semitons) ? [{ de: d, para: p, semitons }] : [];
}));

/** Acordes do tom que entram no nível: os simples e, no difícil, com sétima ou com a terça no baixo. O diminuto fica de fora. */
function acordesDe(tom: string, { graus, enfeites }: (typeof NIVEIS)[NivelOuvido]): string[] {
  const doTom = grausDoTom(tom)!.graus.map((g) => g.acorde);
  return graus.map((g) => g - 1).filter((i) => !doTom[i]!.endsWith('°')).flatMap((i) => {
    const acorde = doTom[i]!;
    if (!enfeites) return [acorde];
    if (menor(acorde)) return [acorde, `${acorde}7`];
    const terca = /^[A-G][#b]?/.exec(doTom[(i + 2) % 7]!)![0];
    return [acorde, `${acorde}/${terca}`, ...(i === 4 ? [`${acorde}7`] : [])];
  });
}

/** Oito perguntas. Até três usam música do culto; as de capotraste só entram para quem usa. */
export function montarRodadaDeTom(semente: number, nivel: NivelOuvido, { capo, musicas }: { capo: boolean; musicas: MusicaParaMudar[] }): RodadaTom {
  const embaralhar = sorteio(semente);
  const regra = NIVEIS[nivel];
  const formas = FORMAS.filter((f) => regra.tons.includes(f));
  const perto = (s: number) => regra.distancias.includes(Math.abs(s));
  // Do tom da forma para cima: o capotraste nunca desce.
  const comCapo = formas.flatMap((de) => regra.tons.flatMap((para) => {
    const casa = resto12(classeDe(para) - classeDe(de));
    return menor(de) === menor(para) && casa >= 1 && casa <= CASA_MAXIMA[nivel] ? [{ de, para, semitons: casa }] : [];
  }));
  const comAcordes = (tipo: 'mudar' | 'soar', lista: Par[]): Pergunta[] =>
    lista.flatMap((par) => acordesDe(par.de, regra).map((acorde) => ({ tipo, ...par, acorde, musica: null })));

  const candidatas = {
    mudar: embaralhar(comAcordes('mudar', pares(regra.tons, regra.tons, perto))),
    soar: embaralhar(comAcordes('soar', comCapo)),
    casa: embaralhar(comCapo.map((par): Pergunta => ({ tipo: 'casa', ...par, acorde: null, musica: null }))),
    igreja: embaralhar(musicas.filter((m) => regra.tons.includes(m.tom)).flatMap((m) => {
      const servem = [...new Set(m.acordes)].filter((a) => (regra.enfeites ? COM_ENFEITE : SIMPLES).test(a));
      return pares([m.tom], regra.tons, perto).flatMap((par) => servem.map((acorde): Pergunta => ({ tipo: 'mudar', ...par, acorde, musica: m.titulo })));
    })),
  };

  const feitas: Pergunta[] = [];
  const chave = (p: Pergunta) => [p.tipo, p.de, p.para, p.acorde].join();
  /** Prefere tons e acorde que ainda não apareceram; sem isso, só não repete a pergunta. */
  const tirar = (lista: Pergunta[]) => {
    const novas = lista.filter((p) => !feitas.some((f) => chave(f) === chave(p)));
    return novas.find((p) => !feitas.some((f) => (f.de === p.de && f.para === p.para) || (p.acorde && f.acorde === p.acorde))) ?? novas[0];
  };
  let daIgreja = 0;
  for (const tipo of capo ? COM_CAPO : SEM_CAPO) {
    const dela = tipo === 'mudar' && daIgreja < DA_IGREJA ? tirar(candidatas.igreja) : undefined;
    if (dela) daIgreja += 1;
    feitas.push(dela ?? tirar(candidatas[tipo])!);
  }

  const perguntas = feitas.map((p, i): PerguntaTom => {
    const id = `t${i + 1}`;
    if (p.tipo === 'casa') {
      const vizinhas = [1, -1, 2, -2, 3].map((d) => p.semitons + d).filter((c) => c >= 1);
      return { ...p, id, certa: `casa ${p.semitons}`, opcoes: embaralhar([p.semitons, ...embaralhar(vizinhas).slice(0, 3)]).map((c) => `casa ${c}`) };
    }
    const mover = (s: number) => transporAcorde(p.acorde!, s, p.para);
    // Erros de verdade: ir para o lado contrário e parar meio tom ou um tom antes ou depois.
    const desvios = [-p.semitons, p.semitons + 1, p.semitons - 1, p.semitons + 2, p.semitons - 2];
    const erradas = desvios.filter((d, j) => resto12(d) !== 0 && resto12(d) !== resto12(p.semitons) && desvios.findIndex((x) => resto12(x) === resto12(d)) === j);
    return { ...p, id, certa: mover(p.semitons), opcoes: embaralhar([p.semitons, ...embaralhar(erradas).slice(0, 3)].map(mover)) };
  });
  return { nivel, perguntas };
}
