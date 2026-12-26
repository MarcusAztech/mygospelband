import type { ItemDoDia, TreinoDoDia } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { antesDoTreino, aquecimentoPrimeiro, DO_TREINO_DA_MUSICA, fraseSequencia, letrasDaSemana, linhaDoRepertorio, resumoDoDia, rotaDoItem } from './dia';

const aula = (aulaId: string, feito = false): ItemDoDia => ({ tipo: 'aula', aulaId, titulo: aulaId, instrumento: 'baixo', minutos: 5, motivo: '', feito, nota: feito ? 80 : null });
const dia = (mais: Partial<TreinoDoDia>): TreinoDoDia => ({
  dia: '2026-12-22', metaMinutos: 10, minutosFeitos: 0, sequencia: { atual: 0, melhor: 0 }, semana: [], precisaNivelar: false, lembreteHora: null, passar: null, paradoHa: null, itens: [], ...mais });

describe('treino de hoje na tela', () => {
  it('aponta o primeiro que falta e enche a barra pela meta', () => {
    const r = resumoDoDia(dia({ minutosFeitos: 5, itens: [aula('baixo-1-1', true), aula('baixo-1-2')] }));
    expect(r).toMatchObject({ percentual: 50, bateuMeta: false });
    expect(r.proximo).toMatchObject({ aulaId: 'baixo-1-2' });
  });
  it('passar da meta não estoura a barra', () => {
    expect(resumoDoDia(dia({ minutosFeitos: 25, itens: [aula('a', true)] }))).toMatchObject({ percentual: 100, bateuMeta: true, proximo: null });
  });
  it('a sequência fala a verdade sobre hoje', () => {
    expect(fraseSequencia(dia({}))).toBe('Pratique hoje para começar uma sequência.');
    expect(fraseSequencia(dia({ sequencia: { atual: 1, melhor: 4 }, minutosFeitos: 5 }))).toBe('Primeiro dia da sequência. Amanhã vira dois.');
    expect(fraseSequencia(dia({ sequencia: { atual: 3, melhor: 4 } }))).toBe('3 dias seguidos. Pratique hoje para não perder.');
  });
  it('quem volta de uma pausa lê que hoje é dia de relembrar', () => {
    const revisao = { ...aula('baixo-1-1'), tipo: 'revisao' } as ItemDoDia;
    expect(fraseSequencia(dia({ paradoHa: 20, itens: [revisao] }))).toBe('Que bom que você voltou. Hoje é dia de relembrar, sem pressa.');
    expect(fraseSequencia(dia({ paradoHa: 20, itens: [aula('baixo-1-1')] }))).toBe('Que bom que você voltou. Pratique hoje para começar uma sequência.');
    expect(fraseSequencia(dia({ paradoHa: 20, minutosFeitos: 5, sequencia: { atual: 1, melhor: 4 } }))).toBe('Primeiro dia da sequência. Amanhã vira dois.');
  });
  it('a semana mostra a letra de cada dia', () => {
    expect(letrasDaSemana([{ dia: '2026-12-20', minutos: 0 }, { dia: '2026-12-22', minutos: 5 }])).toEqual([
      { dia: '2026-12-20', letra: 'D', nome: 'domingo', minutos: 0 }, { dia: '2026-12-22', letra: 'T', nome: 'terça', minutos: 5 }]);
  });
  it('cada item abre a sua tela', () => {
    expect(rotaDoItem(aula('baixo-1-1'))).toBe('/aula/baixo-1-1');
    expect(rotaDoItem({ ...aula('x'), tipo: 'musica', musicaId: 'm', cultoId: 'c', igrejaId: 'i' } as ItemDoDia))
      .toEqual({ pathname: '/treino/[id]', params: { id: 'm', cultoId: 'c', igrejaId: 'i' } });
  });
});

describe('aquecer antes do treino', () => {
  const de = (instrumento: ItemDoDia['instrumento'], aulaId = 'x-2-1') => dia({ itens: [{ ...aula(aulaId), instrumento }] });
  it('leva ao aquecimento do instrumento que vem agora', () => {
    expect(antesDoTreino(de('baixo'))).toEqual({ titulo: 'Aquecer as mãos antes', rota: { pathname: '/dedos', params: { instrumento: 'baixo' } } });
    expect(antesDoTreino(de('bateria'))).toEqual({ titulo: 'Aquecer as mãos antes', rota: '/maos' });
    expect(antesDoTreino(de('voz'))).toEqual({ titulo: 'Aquecer a voz antes', rota: '/aquecer' });
  });
  it('no teclado, o treino abre pelo aquecimento dos cinco dedos, até na primeira aula', () => {
    const teclado = dia({ itens: [{ ...aula('teclado-1-5'), instrumento: 'teclado' }] });
    expect(aquecimentoPrimeiro(teclado)).toEqual({ pathname: '/dedos', params: { instrumento: 'teclado', exercicio: 'cinco', treino: '1' } });
    expect(aquecimentoPrimeiro({ ...teclado, minutosFeitos: 5 })).toBeNull();
    expect(aquecimentoPrimeiro(de('baixo'))).toBeNull();
  });
  it('some depois que o treino começou, quando acabou e nas primeiras aulas', () => {
    expect(antesDoTreino({ ...de('baixo'), minutosFeitos: 5 })).toBeNull();
    expect(antesDoTreino(dia({ itens: [] }))).toBeNull();
    expect(antesDoTreino(de('baixo', 'baixo-1-2'))).toBeNull();
  });
});

describe('passar o repertório na véspera', () => {
  const passar = { igrejaId: 'i', cultoId: 'c', instrumento: 'baixo' as const, dias: 1, musicas: 3, passadasHoje: 0 };
  it('diz quando é e quantas faltam', () => {
    expect(linhaDoRepertorio(passar)).toMatchObject({ quando: 'Você está na escala amanhã', falta: '3 músicas em sequência', feito: false });
    expect(linhaDoRepertorio({ ...passar, dias: 0, passadasHoje: 2 })).toMatchObject({ quando: 'Você está na escala hoje', falta: '2 de 3 músicas passadas hoje', feito: false });
    expect(linhaDoRepertorio({ ...passar, passadasHoje: 3 })).toMatchObject({ falta: 'Todas passadas hoje', feito: true });
  });
  it('abre a tela do repertório daquele culto', () => {
    expect(linhaDoRepertorio(passar).rota).toEqual({ pathname: '/passar/[id]', params: { id: 'c', igrejaId: 'i' } });
  });
});

describe('lista de aulas do treino da música', () => {
  it('é refeita quando a pessoa conclui uma aula, sem refazer o resto do culto', () => {
    const refaz = (queryKey: unknown[]) => DO_TREINO_DA_MUSICA.predicate({ queryKey });
    expect(refaz(['cultos', 'igreja', 'treino', 'culto', 'musica', 'violao'])).toBe(true);
    expect(refaz(['cultos', 'igreja'])).toBe(false);
  });
});
