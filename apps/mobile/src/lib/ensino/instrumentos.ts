import type { InstrumentoEnsino, Trilha } from '@mgb/contratos';

/** Nome na tela e a função que escolhe o ícone (a mesma da escala). */
export const INSTRUMENTOS_ENSINO: Record<InstrumentoEnsino, { rotulo: string; funcao: string }> = {
  teclado: { rotulo: 'Teclado', funcao: 'Teclado' },
  voz: { rotulo: 'Canto', funcao: 'Voz' },
  violao: { rotulo: 'Violão', funcao: 'Violão' },
  guitarra: { rotulo: 'Guitarra', funcao: 'Guitarra' },
  baixo: { rotulo: 'Baixo', funcao: 'Baixo' },
  bateria: { rotulo: 'Bateria', funcao: 'Bateria' },
};

export const ENTRADAS: Record<Trilha['entrada'], string> = { midi: 'Teclado USB', microfone: 'Microfone', bateria: 'USB ou tela' };
