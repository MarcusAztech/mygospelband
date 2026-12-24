import { tr } from '@/lib/idioma';
import type { InstrumentoEnsino, Trilha } from '@mgb/contratos';

/** Nome na tela e a função que escolhe o ícone (a mesma da escala). */
export const INSTRUMENTOS_ENSINO: Record<InstrumentoEnsino, { rotulo: string; funcao: string }> = {
  teclado: { rotulo: tr('Teclado'), funcao: 'Teclado' },
  voz: { rotulo: tr('Canto'), funcao: 'Voz' },
  violao: { rotulo: tr('Violão'), funcao: 'Violão' },
  guitarra: { rotulo: tr('Guitarra'), funcao: 'Guitarra' },
  baixo: { rotulo: tr('Baixo'), funcao: 'Baixo' },
  bateria: { rotulo: tr('Bateria'), funcao: 'Bateria' },
};

export const ENTRADAS: Record<Trilha['entrada'], string> = { midi: tr('Teclado USB'), microfone: tr('Microfone'), bateria: tr('USB ou tela') };
