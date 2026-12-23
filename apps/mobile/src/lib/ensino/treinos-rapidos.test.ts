import { PraticaLivre, type TreinosRapidos } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { fraseDaEvolucao, porAssunto, rapidoParaFirmar, rapidoParaSeguir, RAPIDOS, separarTreinos, situacaoDoTreino } from './treinos-rapidos';

const item = (x: Partial<TreinosRapidos['itens'][number]>): TreinosRapidos['itens'][number] => ({ tipo: 'tom', minutos: 2, paraMim: true, nivel: 1, ultima: null, vezes: 0, ...x });

describe('treinos rápidos', () => {
  it('toda prática tem nome, texto e tela, sem repetir', () => {
    expect(Object.keys(RAPIDOS).sort()).toEqual([...PraticaLivre.options].sort());
    expect(new Set(Object.values(RAPIDOS).map((r) => r.rota)).size).toBe(PraticaLivre.options.length);
  });
  it('resume onde a pessoa está', () => {
    expect(situacaoDoTreino(item({}), '2026-12-22')).toBe('2 min · ainda não fez');
    expect(situacaoDoTreino(item({ nivel: 2, vezes: 3, ultima: { nota: 85, dia: '2026-12-22' } }), '2026-12-22')).toBe('2 min · nível normal · nota 85 hoje');
    expect(situacaoDoTreino(item({ nivel: 3, vezes: 3, ultima: { nota: 40, dia: '2026-12-21' } }), '2026-12-22')).toBe('2 min · nível difícil · nota 40 ontem');
    expect(situacaoDoTreino(item({ tipo: 'graus', minutos: 1, nivel: null, vezes: 1, ultima: { nota: 70, dia: '2026-11-30' } }), '2026-12-22')).toBe('1 min · nota 70 há 22 dias');
  });
});

describe('treinos do instrumento da pessoa', () => {
  it('separa os dela dos outros, cada grupo na ordem que veio', () => {
    const itens = [item({ tipo: 'ouvido' }), item({ tipo: 'tom', paraMim: false }), item({ tipo: 'ritmo' }), item({ tipo: 'trocas', paraMim: false })];
    const { meus, outros } = separarTreinos(itens);
    expect([meus.map((i) => i.tipo), outros.map((i) => i.tipo)]).toEqual([['ouvido', 'ritmo'], ['tom', 'trocas']]);
  });
});

describe('treinos por assunto', () => {
  it('todo treino está num assunto, e num só', () => {
    const grupos = porAssunto(PraticaLivre.options.map((tipo) => item({ tipo })));
    expect(grupos.flatMap((g) => g.itens.map((i) => i.tipo)).sort()).toEqual([...PraticaLivre.options].sort());
    expect(new Set(grupos.map((g) => g.nome)).size).toBe(grupos.length);
  });
  it('só mostra assunto que tem treino, com os nomes à vista', () => {
    const grupos = porAssunto([item({ tipo: 'ritmo' }), item({ tipo: 'ouvido' }), item({ tipo: 'frases' })]);
    expect(grupos.map((g) => [g.nome, g.resumo])).toEqual([['Ouvido', 'Treino de ouvido, Repetir de ouvido'], ['Ritmo', 'Ler ritmo']]);
  });
});

describe('evolução de um treino rápido', () => {
  const feitas = (notas: number[], nivel: 1 | 2 | 3 | null = null) => notas.map((nota) => ({ nota, dia: '2026-12-22', nivel }));
  it('com poucas vezes, não tira conclusão', () => {
    expect(fraseDaEvolucao(feitas([70]))).toBe('Faça mais 2 vezes para eu comparar.');
    expect(fraseDaEvolucao(feitas([70, 90]))).toBe('Faça mais 1 vez para eu comparar.');
  });
  it('compara o começo com o fim', () => {
    expect(fraseDaEvolucao(feitas([50, 60, 70, 80]))).toBe('Subiu de 55 para 75, em média.');
    expect(fraseDaEvolucao(feitas([90, 80, 60]))).toBe('Caiu de 90 para 60, em média. Volte com calma.');
    expect(fraseDaEvolucao(feitas([70, 74, 72, 73]))).toBe('Firme perto de 72.');
  });
  it('mudar de nível conta mais do que a nota, que recomeça', () => {
    expect(fraseDaEvolucao([...feitas([85, 90], 1), ...feitas([60, 65], 2)])).toBe('Passou do nível fácil para o normal.');
    expect(fraseDaEvolucao([...feitas([30, 20], 3), ...feitas([70], 2)])).toBe('Voltou do nível difícil para o normal, para firmar.');
    expect(fraseDaEvolucao([...feitas([85], 1), ...feitas([60, 65, 80, 85], 2), ...feitas([80], 1)])).toBe('Firme perto de 83.');
  });
});

describe('treino rápido quando o plano do dia acaba', () => {
  const feita = { tipo: 'aula', aulaId: 'baixo-1-1', titulo: 'x', instrumento: 'baixo', minutos: 5, motivo: '', feito: true, nota: 80 } as const;
  const plano = { metaMinutos: 10, minutosFeitos: 5, precisaNivelar: false, itens: [feita] };
  const rapidos: TreinosRapidos = { hoje: '2026-12-22', itens: [item({ tipo: 'ritmo', minutos: 4 }), item({})], sugestao: 'tom', motivoDaSugestao: 'Retome este.' };
  it('oferece a sugestão só quando falta meta e não falta nada do plano', () => {
    expect(rapidoParaSeguir(plano, rapidos)).toMatchObject({ tipo: 'tom', minutos: 2, nome: 'Mudar de tom', rota: '/mudar-tom' });
    expect(rapidoParaSeguir({ ...plano, minutosFeitos: 10 }, rapidos)).toBeNull();
    expect(rapidoParaSeguir({ ...plano, itens: [feita, { ...feita, feito: false, nota: null }] }, rapidos)).toBeNull();
    expect(rapidoParaSeguir({ ...plano, precisaNivelar: true }, rapidos)).toBeNull();
  });
  it('sem sugestão ou sem resposta, não oferece nada', () => {
    expect(rapidoParaSeguir(plano, { ...rapidos, sugestao: null })).toBeNull();
    expect(rapidoParaSeguir(plano, undefined)).toBeNull();
    expect(rapidoParaSeguir(undefined, rapidos)).toBeNull();
  });
});

describe('treino que firma a aula', () => {
  const treino = { tipo: 'trocas' as const, motivo: 'Trocar sem parar.' };
  const rapidos: TreinosRapidos = { hoje: '2026-12-22', sugestao: 'tom', motivoDaSugestao: 'Retome este.', itens: [item({ tipo: 'tom' }), item({ tipo: 'trocas', minutos: 1, nivel: null, ultima: { nota: 60, dia: '2026-12-21' } })] };

  it('traz o nome, os minutos, a tela e o motivo', () => {
    expect(rapidoParaFirmar(treino, rapidos)).toMatchObject({ nome: 'Troca de acordes', minutos: 1, rota: '/trocas-acordes', motivo: 'Trocar sem parar.' });
  });
  it('não oferece de novo o que já foi feito hoje', () => {
    const feito = { ...rapidos, itens: [item({ tipo: 'trocas', ultima: { nota: 60, dia: '2026-12-22' } })] };
    expect(rapidoParaFirmar(treino, feito)).toBeNull();
  });
  it('não oferece nada quando a aula não tem treino, a lista não chegou ou o plano já mostra o mesmo', () => {
    expect(rapidoParaFirmar(null, rapidos)).toBeNull();
    expect(rapidoParaFirmar(undefined, rapidos)).toBeNull();
    expect(rapidoParaFirmar(treino, undefined)).toBeNull();
    expect(rapidoParaFirmar(treino, rapidos, 'trocas')).toBeNull();
  });
});
