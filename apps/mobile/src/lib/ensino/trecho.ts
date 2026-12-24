import { tr } from '@/lib/idioma';
import type { Exercicio } from '@mgb/contratos';

/** Recorta uma parte da música inteira para repetir, mais devagar. Sem React, para poder testar. */

type MusicaInteira = Extract<Exercicio, { tipo: 'musica' | 'musica-canto' }>;

export const VELOCIDADES = [60, 80, 100] as const;
export type Velocidade = (typeof VELOCIDADES)[number];

const VEZES = 3;
const LIMITE_MS = 120_000;
const FIRMOU = 80;
const SE_PERDEU = 60;

/** "Refrão (1 de 2)" e "Refrão (2 de 2)" são a mesma parte. */
export const nomeDaParte = (nome: string) => nome.replace(/ \(\d+ de \d+\)$/, '');

export const partesParaRepetir = (musica: MusicaInteira) => [...new Set(musica.partes.map((p) => nomeDaParte(p.nome)))];

export function trechoDaMusica(musica: MusicaInteira, nome: string, velocidade: Velocidade): MusicaInteira | null {
  const i = musica.partes.findIndex((p) => nomeDaParte(p.nome) === nome);
  const parte = musica.partes[i];
  if (!parte) return null;
  const fim = musica.partes[i + 1]?.tempo ?? musica.tempos;
  const dura = fim - parte.tempo;
  const bpm = Math.round((musica.bpm * velocidade) / 100);
  const vezes = (VEZES * dura * 60_000) / bpm > LIMITE_MS ? VEZES - 1 : VEZES;
  const voltas = Array.from({ length: vezes }, (_, v) => v);
  const comum = {
    id: 'repetir-parte', bpm, tempos: dura * vezes, instrucao: tr('Repita {0} {1} vezes, sem parar entre uma e outra.', nome, vezes),
    partes: voltas.map((v) => ({ ...parte, nome: tr('{0}, {1}ª vez', nome, v + 1), tempo: v * dura })),
  };
  if (musica.tipo === 'musica-canto') return { ...musica, ...comum };
  const golpes = musica.golpes.filter((g) => g.tempo >= parte.tempo && g.tempo < fim);
  if (golpes.length === 0) return null;
  return { ...musica, ...comum, golpes: voltas.flatMap((v) => golpes.map((g) => ({ ...g, tempo: g.tempo - parte.tempo + v * dura }))) };
}

/** Para onde ir depois desta nota. Nulo quando a parte já está firme na velocidade da música. */
export function proximaVelocidade(atual: Velocidade, nota: number): Velocidade | null {
  const i = VELOCIDADES.indexOf(atual);
  if (nota >= FIRMOU) return VELOCIDADES[i + 1] ?? null;
  return nota < SE_PERDEU ? VELOCIDADES[Math.max(0, i - 1)]! : atual;
}
