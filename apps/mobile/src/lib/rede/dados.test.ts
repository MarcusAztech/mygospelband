import { describe, expect, it } from 'vitest';
import { comoToca, estrelas, fraseDaReputacao, fraseDaVez, fraseDosAvisados, noMapa, proximosNaRede, quemChamou, recursos, situacaoDaVaga, situacaoDoConvite } from './dados';

const sem = (t: string | null) => t?.replace(/\u00a0/g, ' ');

describe('rede de músicos', () => {
  it('diz como a pessoa toca', () => {
    expect(comoToca({ aceita: 'voluntario', cacheMinimoCentavos: null })).toBe('Toca como voluntário');
    expect(sem(comoToca({ aceita: 'os_dois', cacheMinimoCentavos: 150_00 }))).toMatch(/^Toca como voluntário ou com cachê a partir de R\$ 150/);
    expect(comoToca({ aceita: 'cache', cacheMinimoCentavos: null })).toBe('Toca com cachê a combinar');
    expect(recursos({ veiculo: false, instrumentoProprio: false })).toBeNull();
  });
  it('mostra de quem é a vez', () => {
    expect(situacaoDoConvite({ situacao: 'aberto', minhaVez: true }).rotulo).toBe('Falta você responder');
    const c = { situacao: 'aberto', minhaVez: true, valorCentavos: 200_00 } as const;
    expect(sem(fraseDaVez({ ...c, sentido: 'recebido' }, 'Ana S.'))).toMatch(/^Ana S\. oferece R\$ 200/);
    expect(sem(fraseDaVez({ ...c, sentido: 'enviado' }, 'Ana S.'))).toMatch(/^Ana S\. pede cachê de R\$ 200/);
    expect(fraseDaVez({ ...c, situacao: 'aceito', sentido: 'enviado' }, 'Ana S.')).toBeNull();
  });
  it('no Hoje, só o que espera resposta minha ou vai acontecer', () => {
    const c = (situacao: string, minhaVez: boolean, quando: string) => ({ situacao, minhaVez, quando }) as never;
    const itens = [c('aberto', true, '2027-01-02'), c('aberto', false, '2027-01-02'), c('aceito', false, '2027-01-02'), c('aceito', false, '2026-01-02')];
    expect(proximosNaRede(itens, new Date('2026-12-23'))).toHaveLength(2);
  });
  it('na vaga, diz quem se ofereceu', () => {
    const c = { situacao: 'aberto', minhaVez: true, sentido: 'enviado', vagaId: 'v', outro: { nome: 'Ana S.' } } as const;
    expect(quemChamou(c)).toBe('Ana S. se ofereceu');
    expect(quemChamou({ ...c, sentido: 'recebido' })).toBe('Você se ofereceu para Ana S.');
    expect(quemChamou({ ...c, vagaId: null })).toBe('Você chamou Ana S.');
    expect(fraseDaVez({ ...c, valorCentavos: null }, 'Ana S.')).toBe('Ana S. quer tocar como voluntário.');
    expect(sem(fraseDaVez({ ...c, valorCentavos: 200_00 }, 'Ana S.'))).toMatch(/^Ana S\. quer tocar por R\$ 200/);
    const v = { situacao: 'aberta', minha: true, ofertas: 2, conviteId: null } as const;
    expect([situacaoDaVaga(v)?.rotulo, situacaoDaVaga({ ...v, minha: false })]).toEqual(['2 pessoas se ofereceram', null]);
    expect(fraseDosAvisados(1)).toContain('1 músico por perto');
  });
  it('depois de tocar, lembra de avaliar', () => {
    const c = (pode: boolean) => ({ situacao: 'aceito', minhaVez: false, quando: '2026-12-20', avaliacao: { pode, ate: '2027-01-03', minha: null, dela: null } }) as never;
    expect(situacaoDoConvite(c(true)).rotulo).toBe('Falta avaliar');
    expect(situacaoDoConvite(c(false)).rotulo).toBe('Aconteceu');
    expect(proximosNaRede([c(true), c(false)], new Date('2026-12-23'))).toHaveLength(1);
    expect([estrelas(4), fraseDaReputacao({ media: 5, pessoas: 3 })]).toEqual(['★★★★☆', '★ 5,0 · 3 pessoas avaliaram']);
  });
  it('no mapa, quem está mais longe fica mais longe do centro e ninguém sai dele', () => {
    const [a, b, c] = noMapa([{ ateKm: 2 }, { ateKm: 25 }, { ateKm: 50 }], 25).map((p) => Math.hypot(p.x, p.y));
    expect(a!).toBeLessThan(b!);
    expect(c!).toBeLessThanOrEqual(0.901);
  });
});
