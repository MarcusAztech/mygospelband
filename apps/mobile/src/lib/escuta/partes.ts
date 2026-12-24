import { tr } from '@/lib/idioma';
import type { Analise, Parte } from '@mgb/escuta';

/** As partes do jeito que a pessoa ouve a música: dividir uma em duas, ou juntar com a de antes. */

type Compassos = Analise['compassos'];

/** "Parte B" é nome provisório, dado enquanto ninguém diz o que é. */
const PROVISORIO = /^Parte [A-Z]$/;

const comLimites = (p: Parte, compassos: Compassos, de: number, ate: number): Parte =>
  ({ ...p, compasso: de, compassos: ate - de, em: compassos[de]!.em, ate: compassos[ate - 1]!.ate });

function nomeLivre(partes: readonly Parte[]): string {
  for (let i = 0; i < 26; i++) {
    const nome = tr('Parte {0}', String.fromCharCode(65 + i));
    if (!partes.some((p) => p.nome === nome)) return nome;
  }
  return tr('Parte Z');
}

/** Quem toca no trecho, conforme o tempo que cada parte ocupa nele. Nulo se alguma não sabe. */
function quemToca(partes: readonly Parte[], em: number, ate: number): Parte['tocam'] {
  const pesos = partes.map((p) => ({ tocam: p.tocam, peso: Math.min(p.ate, ate) - Math.max(p.em, em) })).filter((x) => x.peso > 0);
  const total = pesos.reduce((s, x) => s + x.peso, 0);
  if (total === 0 || pesos.some((x) => !x.tocam)) return null;
  const media = (k: keyof NonNullable<Parte['tocam']>) => pesos.reduce((s, x) => s + x.tocam![k] * x.peso, 0) / total;
  return { voz: media('voz'), bateria: media('bateria'), baixo: media('baixo'), outros: media('outros') };
}

/** A partir do compasso `em` começa outra parte. */
export function dividirParte(partes: Parte[], compassos: Compassos, qual: number, em: number): Parte[] {
  const p = partes[qual];
  if (!p || em <= p.compasso || em >= p.compasso + p.compassos) return partes;
  const nova = { ...p, nome: nomeLivre(partes), grupo: Math.max(...partes.map((x) => x.grupo)) + 1 };
  return [...partes.slice(0, qual), comLimites(p, compassos, p.compasso, em), comLimites(nova, compassos, em, p.compasso + p.compassos), ...partes.slice(qual + 1)];
}

/** Vira uma só com a de antes, que fica com o nome. */
export function juntarPartes(partes: Parte[], qual: number): Parte[] {
  const antes = partes[qual - 1];
  const p = partes[qual];
  if (!antes || !p) return partes;
  return [...partes.slice(0, qual - 1), { ...antes, compassos: antes.compassos + p.compassos, ate: p.ate, tocam: quemToca([antes, p], antes.em, p.ate) }, ...partes.slice(qual + 1)];
}

/** Com outro andamento, ou depois de separar os instrumentos, as divisões da pessoa ficam no mesmo lugar da gravação. */
export function levarPartes(minhas: readonly Parte[], compassos: Compassos, novas: readonly Parte[]): Parte[] {
  if (compassos.length === 0) return [];
  const perto = (hora: number) => compassos.reduce((melhor, c, i) => (Math.abs(c.em - hora) < Math.abs(compassos[melhor]!.em - hora) ? i : melhor), 0);
  const comecos = minhas.map((p, i) => ({ p, de: i === 0 ? 0 : perto(p.em) }));
  // Duas partes no mesmo compasso novo: a primeira não tem mais onde ficar.
  const ficam = comecos.filter((x, i) => x.de < (comecos[i + 1]?.de ?? compassos.length));
  return ficam.map(({ p, de }, i) => {
    const nova = comLimites(p, compassos, i === 0 ? 0 : de, ficam[i + 1]?.de ?? compassos.length);
    const igual = PROVISORIO.test(p.nome) && novas.find((n) => Math.min(n.ate, nova.ate) - Math.max(n.em, nova.em) > (nova.ate - nova.em) / 2);
    return { ...nova, nome: igual ? igual.nome : p.nome, tocam: quemToca(novas, nova.em, nova.ate) };
  });
}
