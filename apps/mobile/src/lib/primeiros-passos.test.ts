import type { Culto, Musica } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { primeirosPassos } from './primeiros-passos';

const semUso = { ultimaVez: null, ultimoTom: null, proximaVez: null, vezesRecentes: 0 };
const musica = (m: Partial<Musica> = {}) => ({ camada: 'igreja', versoes: [], uso: semUso, ...m }) as unknown as Musica;
const culto = (itens = 0) => ({ repertorio: Array.from({ length: itens }) }) as unknown as Culto;
const feitos = (d: Parameters<typeof primeirosPassos>[0]) => primeirosPassos(d).filter((p) => p.feito).map((p) => p.chave);

describe('primeiros passos', () => {
  it('igreja recém-criada tem tudo por fazer, mesmo com o catálogo público cheio', () => {
    expect(feitos({ membros: 1, musicas: [musica({ camada: 'comunidade' })], cultos: [] })).toEqual([]);
  });

  it('cada passo se marca sozinho', () => {
    expect(feitos({ membros: 1, musicas: [musica()], cultos: [] })).toEqual(['musicas']);
    expect(feitos({ membros: 1, musicas: [musica()], cultos: [culto()] })).toEqual(['musicas', 'culto']);
    expect(feitos({ membros: 2, musicas: [musica()], cultos: [culto(3)] })).toEqual(['musicas', 'culto', 'repertorio', 'convidar']);
  });

  it('igreja que já tocou não volta a ver os passos por estar sem culto marcado', () => {
    const uso = { ...semUso, ultimaVez: '2026-11-01T19:00:00.000Z' };
    expect(feitos({ membros: 5, musicas: [musica({ uso })], cultos: [] })).toHaveLength(4);
  });
});
