import { describe, expect, it } from 'vitest';
import { FERRAMENTAS_DA_ESCOLA, ferramentasDoCartao } from './ferramentas-da-escola';

const nomes = (lista: { cartao: string }[]) => lista.map((f) => f.cartao);

describe('ferramentasDoCartao', () => {
  it('quem toca bateria vê primeiro as gerais e as dela; o resto fica para abrir', () => {
    const { minhas, outras } = ferramentasDoCartao(['bateria']);
    expect(nomes(minhas)).toEqual(['Afinador, metrônomo e fundo', 'Tirar a música de uma gravação', 'Tocar os seus acordes com a banda', 'Exercícios de mão', 'Viradas da bateria', 'A bateria da música inteira']);
    expect(nomes(outras)).toContain('Ver a minha voz');
    expect(nomes(outras)).not.toContain('Viradas da bateria');
  });
  it('quem toca mais de um instrumento soma os dois', () => {
    expect(nomes(ferramentasDoCartao(['bateria', 'voz']).minhas)).toEqual(expect.arrayContaining(['Exercícios de mão', 'Respirar para cantar']));
  });
  it('sem instrumento escolhido, só as que servem para todos: a lista inteira empurrava as aulas para baixo', () => {
    const { minhas, outras } = ferramentasDoCartao([]);
    expect(nomes(minhas)).toEqual(['Afinador, metrônomo e fundo', 'Tirar a música de uma gravação', 'Tocar os seus acordes com a banda']);
    expect(outras.length).toBeGreaterThan(6);
  });
  it('cada tela aparece uma vez só, e toda tela aberta sem login chega ao cartão ou tem cartão próprio', () => {
    const telas = (rotas: unknown[]) => new Set(rotas.map((r) => String(r).split('?')[0]));
    const { minhas, outras } = ferramentasDoCartao([]);
    const noCartao = [...minhas, ...outras];
    expect(new Set(noCartao.map((f) => f.rota)).size).toBe(noCartao.length);
    const faltam = [...telas(FERRAMENTAS_DA_ESCOLA.filter((f) => !f.pedeLogin).map((f) => f.rota))].filter((t) => !telas(noCartao.map((f) => f.rota)).has(t));
    expect(faltam).toEqual(['/dicionario']);
  });
});
