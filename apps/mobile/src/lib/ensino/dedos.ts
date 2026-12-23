/** Que dedo toca cada nota da escala no teclado, em uma oitava subindo. Descendo, é o mesmo caminho de volta. */
export interface DedosDaEscala { direita: number[]; esquerda: number[] }

const D_PADRAO = '12312345', E_PADRAO = '54321321';
/** Pela tônica (Dó = 0): primeiro a mão direita, depois a esquerda. As que faltam usam os dedos de Dó. */
const MAIORES: Record<number, [string, string]> = {
  1: ['23123412', '32143213'], 3: ['31234123', '32143213'], 5: ['12341234', E_PADRAO], 6: ['23412312', '43213214'],
  8: ['34123123', '32143213'], 10: ['21231234', '32143213'], 11: [D_PADRAO, '43214321'],
};
/** Menor natural. */
const MENORES: Record<number, [string, string]> = {
  1: ['34123123', '32143213'], 3: ['31234123', '21432132'], 5: ['12341234', E_PADRAO], 6: ['34123123', '43213214'],
  8: ['34123123', '32132143'], 10: ['21231234', '21321432'], 11: [D_PADRAO, '43214321'],
};

export function dedosDaEscala(tonica: number, menor: boolean): DedosDaEscala {
  const [direita, esquerda] = (menor ? MENORES : MAIORES)[tonica] ?? [D_PADRAO, E_PADRAO];
  return { direita: [...direita].map(Number), esquerda: [...esquerda].map(Number) };
}
