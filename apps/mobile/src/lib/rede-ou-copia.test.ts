import { describe, expect, it } from 'vitest';
import { copiaVale, falhaDeRede, guardavel, redeOuCopia } from './rede-ou-copia';

const id = '01a29aed-a862-737b-9ae0-a7ca1e0995ad';
const copia = async () => ({ em: 5, dados: 'velho' });
const nada = async () => null;
const daApi = (e: unknown) => e === 'api';

describe('cópia para usar sem internet', () => {
  it('guarda só o que a banda usa no culto', () => {
    for (const c of ['/v1/eu', `/v1/igrejas/${id}/cultos`, `/v1/igrejas/${id}/anotacoes`, `/v1/igrejas/${id}/cultos/${id}/letras`, `/v1/igrejas/${id}/musicas?limite=1000`, `/v1/igrejas/${id}/repertorios?limite=100`, `/v1/igrejas/${id}/musicas/${id}/versoes/${id}/letra`]) expect(guardavel(c)).toBe(true);
    for (const c of [`/v1/igrejas/${id}/cultos/${id}/telao`, `/v1/igrejas/${id}/membros`, '/v1/revisao/pedidos', `/v1/igrejas/${id}/letras`, `/v1/igrejas/${id}/musicas/${id}/versoes/${id}/letra/anteriores`]) expect(guardavel(c)).toBe(false);
  });

  it('guarda também o que se estuda: trilhas, aulas, progresso e o treino da música do culto', () => {
    for (const c of ['/v1/trilhas', '/v1/aulas/baixo-1-1', '/v1/progresso', '/v1/revisao-rapida', '/v1/caderno', `/v1/igrejas/${id}/cultos/${id}/musicas/${id}/treino?instrumento=baixo`, `/v1/igrejas/${id}/cultos/${id}/musicas/${id}/treino?instrumento=violao&batida=balada%20lenta`]) expect(guardavel(c)).toBe(true);
    for (const c of ['/v1/aulas/baixo-1-1/resultado', '/v1/aulas/baixo-1-1/anotacao', `/v1/igrejas/${id}/musicas/${id}/treinos`]) expect(guardavel(c)).toBe(false);
  });

  it('guarda os treinos rápidos e o dicionário', () => {
    for (const c of ['/v1/praticas-livres', '/v1/dicionario', '/v1/solos', '/v1/solos/noite-de-paz', '/v1/eu/voz', '/v1/ouvido/rodada', '/v1/decorar/rodada?nivel=2', '/v1/pulso', `/v1/dedilhado?musicaId=${id}&cultoId=${id}`, '/v1/escalas?tipo=completa', '/v1/aquecimento?voz=grave', '/v1/trocas-de-acordes']) expect(guardavel(c)).toBe(true);
    for (const c of ['/v1/ouvido', '/v1/professor', '/v1/pulsos']) expect(guardavel(c)).toBe(false);
  });

  it('guarda o que a pessoa já praticou: o mês, as conquistas e a evolução', () => {
    for (const c of ['/v1/praticas/mes?mes=2026-12', '/v1/praticas/dia?dia=2026-12-22', '/v1/conquistas', '/v1/praticas-livres/evolucao']) expect(guardavel(c)).toBe(true);
    for (const c of ['/v1/praticas', '/v1/praticas/mes?mes=2026-12&outro=1']) expect(guardavel(c)).toBe(false);
  });

  it('o plano do dia só vale no próprio dia, no horário de Brasília', () => {
    expect(guardavel('/v1/treino-do-dia')).toBe(true);
    const plano = { dia: '2026-12-22' };
    expect(copiaVale('/v1/treino-do-dia', plano, Date.parse('2026-12-23T02:59:00Z'))).toBe(true);
    expect(copiaVale('/v1/treino-do-dia', plano, Date.parse('2026-12-23T03:00:00Z'))).toBe(false);
    expect(copiaVale('/v1/trilhas', {}, Date.now())).toBe(true);
  });

  it('sem conexão, a mensagem é em português; pedido cancelado continua cancelado', () => {
    expect((falhaDeRede(new TypeError('Failed to fetch')) as Error).message).toBe('Sem conexão com a internet agora.');
    const cancelado = Object.assign(new Error('aborted'), { name: 'AbortError' });
    expect(falhaDeRede(cancelado)).toBe(cancelado);
  });

  it('a rede vale mais que a cópia, e a cópia vale quando a rede cai ou demora', async () => {
    expect(await redeOuCopia(Promise.resolve('novo'), copia, daApi)).toEqual({ dados: 'novo', em: null });
    expect(await redeOuCopia(Promise.reject('caiu'), copia, daApi)).toEqual({ dados: 'velho', em: 5 });
    expect(await redeOuCopia(new Promise<string>(() => undefined), copia, daApi, 5)).toEqual({ dados: 'velho', em: 5 });
  });

  it('sem cópia, espera a rede ou mostra o erro; recusa da API nunca vira cópia', async () => {
    const lenta = new Promise<string>((r) => { setTimeout(() => r('novo'), 20); });
    expect(await redeOuCopia(lenta, nada, daApi, 5)).toEqual({ dados: 'novo', em: null });
    await expect(redeOuCopia(Promise.reject('caiu'), nada, daApi)).rejects.toBe('caiu');
    await expect(redeOuCopia(Promise.reject('api'), copia, daApi)).rejects.toBe('api');
  });
});
