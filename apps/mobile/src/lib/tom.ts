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
  const quanto = Math.abs(n) === 1 ? '1 semitom' : `${Math.abs(n)} semitons`;
  const casa = (n + 12) % 12;
  const capo = casa <= 7 ? ` No violão, capotraste na casa ${casa} com os acordes de ${gravacao}.` : '';
  return `A gravação está em ${gravacao}: ${quanto} ${n > 0 ? 'acima' : 'abaixo'} para chegar em ${culto}.${capo}`;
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
  if (d === 0) return a.menor === b.menor ? 'mesmo tom' : 'tom relativo, as mesmas notas';
  if (d === 5 || d === 7) return 'tom vizinho, passa fácil';
  const n = a.menor === b.menor ? semitons(de, para) : null;
  if (!n) return 'muda bastante de tom';
  const quanto = Math.abs(n) === 1 ? 'meio tom' : Math.abs(n) === 2 ? '1 tom' : `${Math.abs(n)} semitons`;
  return `${n > 0 ? 'sobe' : 'desce'} ${quanto}`;
}
