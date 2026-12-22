import { z } from 'zod';
import { NivelOuvido } from './ouvido.js';

/** Leitura de notas na pauta. */
export const Clave = z.enum(['sol', 'fa']);
export type Clave = z.infer<typeof Clave>;

export const NotaEscrita = z.object({
  /** Lugar na pauta: sete por oitava, contando do Dó. O Dó central é 28, o Ré ao lado é 29. */
  passo: z.number().int().min(0).max(69),
  /** 1 é sustenido, -1 é bemol. */
  acidente: z.union([z.literal(-1), z.literal(0), z.literal(1)]),
});
export type NotaEscrita = z.infer<typeof NotaEscrita>;

/** A nota da linha de baixo de cada clave: Mi na de sol, Sol na de fá. */
export const LINHA_DE_BAIXO: Record<Clave, number> = { sol: 30, fa: 18 };

const BRANCAS = [0, 2, 4, 5, 7, 9, 11];
const NOMES = ['Dó', 'Ré', 'Mi', 'Fá', 'Sol', 'Lá', 'Si'];
export const midiEscrito = ({ passo, acidente }: NotaEscrita): number => 12 * (Math.floor(passo / 7) + 1) + BRANCAS[passo % 7]! + acidente;
export const nomeEscrito = ({ passo, acidente }: NotaEscrita): string => `${NOMES[passo % 7]}${acidente === 1 ? '#' : acidente === -1 ? '♭' : ''}`;

export const ExercicioLeitura = z.discriminatedUnion('tipo', [
  /** Ver a nota e escolher o nome. */
  z.object({ id: z.string(), tipo: z.literal('nomear'), clave: Clave, nota: NotaEscrita, opcoes: z.array(z.string()).length(4) }),
  /** Ler as notas em ordem e tocar cada uma na tecla certa, sem tempo marcado. */
  z.object({ id: z.string(), tipo: z.literal('tocar'), clave: Clave, notas: z.array(NotaEscrita).length(4) }),
]);
export type ExercicioLeitura = z.infer<typeof ExercicioLeitura>;

export const RodadaLeitura = z.object({ nivel: NivelOuvido, exercicios: z.array(ExercicioLeitura) });
export type RodadaLeitura = z.infer<typeof RodadaLeitura>;
