import { tr } from '@/lib/idioma';
/** Contas de tom, sem React, para poder testar. */

export const NOTAS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

/** Lê "F#m" → { nota: 'F#', menor: true }. Texto que não é tom conhecido volta como nulo. */
export function lerTom(tom: string): { nota: string; menor: boolean } | null {
  const m = /^([A-G](?:#|b)?)(m?)$/.exec(tom.trim());
  if (!m) return null;
  const equivalentes: Record<string, string> = { Db: 'C#', 'D#': 'Eb', Gb: 'F#', 'G#': 'Ab', 'A#': 'Bb' };
  return { nota: equivalentes[m[1]!] ?? m[1]!, menor: m[2] === 'm' };
}

/** Semitons de um tom ao outro pelo caminho mais curto (-5 a 6). Nulo se falta um tom ou se um é maior e o outro menor. */
export function semitons(de: string | null, para: string | null): number | null {
  const a = lerTom(de ?? '');
  const b = lerTom(para ?? '');
  if (!a || !b || a.menor !== b.menor) return null;
  const i = (nota: string) => (NOTAS as readonly string[]).indexOf(nota);
  const sobe = (i(b.nota) - i(a.nota) + 12) % 12;
  return sobe > 6 ? sobe - 12 : sobe;
}

/** Tom dos acordes que a mão faz com o capotraste na casa dada. Nulo se o tom não é conhecido. */
export function tomComCapo(tom: string | null, casa: number): string | null {
  const t = lerTom(tom ?? '');
  if (!t) return null;
  const i = (NOTAS as readonly string[]).indexOf(t.nota);
  return i < 0 ? null : `${NOTAS[(i - (casa % 12) + 12) % 12]}${t.menor ? 'm' : ''}`;
}

/** Como sair do tom da gravação para o tom do culto. Nulo quando não há o que mudar. */
export function mudancaDeTom(gravacao: string | null, culto: string | null): string | null {
  const n = semitons(gravacao, culto);
  if (!n) return null;
  const quanto = Math.abs(n) === 1 ? tr('1 semitom') : tr('{0} semitons', Math.abs(n));
  const casa = (n + 12) % 12;
  const capo = casa <= 7 ? tr(' No violão, capotraste na casa {0} com os acordes de {1}.', casa, gravacao) : '';
  return tr('A gravação está em {0}: {1} {2} para chegar em {3}.{4}', gravacao, quanto, n > 0 ? tr('acima') : tr('abaixo'), culto, capo);
}

/** Quantos semitons separam os dois tons, de 0 a 11. Tom menor conta como o maior relativo: Em e G têm as mesmas notas. */
function distancia(de: string | null, para: string | null): number | null {
  const a = lerTom(de ?? '');
  const b = lerTom(para ?? '');
  if (!a || !b) return null;
  const maior = (t: { nota: string; menor: boolean }) => ((NOTAS as readonly string[]).indexOf(t.nota) + (t.menor ? 3 : 0)) % 12;
  if (NOTAS.every((n) => n !== a.nota) || NOTAS.every((n) => n !== b.nota)) return null;
  return (maior(b) - maior(a) + 12) % 12;
}

/** Uma música emenda na outra sem susto: mesmo tom, relativo ou vizinho. */
export const passaFacil = (de: string | null, para: string | null): boolean => [0, 5, 7].includes(distancia(de, para) ?? -1);

/** Como o ouvido sente a troca de uma música para a outra. Nulo quando falta um dos tons. */
export function passagem(de: string | null, para: string | null): string | null {
  const a = lerTom(de ?? '');
  const b = lerTom(para ?? '');
  const d = distancia(de, para);
  if (!a || !b || d === null) return null;
  if (d === 0) return a.menor === b.menor ? tr('mesmo tom') : tr('tom relativo, as mesmas notas');
  if (d === 5 || d === 7) return tr('tom vizinho, passa fácil');
  const n = a.menor === b.menor ? semitons(de, para) : null;
  if (!n) return tr('muda bastante de tom');
  const quanto = Math.abs(n) === 1 ? tr('meio tom') : Math.abs(n) === 2 ? tr('1 tom') : tr('{0} semitons', Math.abs(n));
  return `${n > 0 ? tr('sobe') : tr('desce')} ${quanto}`;
}
