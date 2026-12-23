import type { MesDePratica } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { casasDoMes, fraseDaComparacao, fraseDoMes, linhaDaPratica, mesAoLado, nomeDoDia, nomeDoMes } from './mes-de-pratica';

const mes = (mais: Partial<MesDePratica>): MesDePratica => ({ mes: '2026-12', dias: [], minutos: { aulas: 0, musicas: 0, rapidos: 0 }, antes: { dias: 0, minutos: 0 }, primeiroMes: '2026-10', ...mais });
const dias = (n: number, minutos = 10) => Array.from({ length: n }, (_, i) => ({ dia: `2026-12-${String(i + 1).padStart(2, '0')}`, minutos }));

describe('mês de prática', () => {
  it('diz os dias e o tempo do mês', () => {
    expect(fraseDoMes(mes({ dias: dias(1, 8) }))).toBe('1 dia de prática, 8 min no total.');
    expect(fraseDoMes(mes({ dias: dias(12, 10) }))).toBe('12 dias de prática, 2 h no total.');
    expect(fraseDoMes(mes({ dias: dias(2, 35) }))).toBe('2 dias de prática, 1 h 10 min no total.');
    expect(fraseDoMes(mes({}))).toBe('Nenhum dia de prática neste mês.');
  });

  it('compara os dias, que é o que mais conta, e não cobra de quem começou agora', () => {
    expect(fraseDaComparacao(mes({ dias: dias(5), antes: { dias: 3, minutos: 1 } }), '2026-12-10')).toBe('2 dias a mais do que no mês anterior até este dia.');
    expect(fraseDaComparacao(mes({ dias: dias(2), antes: { dias: 3, minutos: 1 } }), '2026-12-10')).toBe('1 dia a menos do que no mês anterior até este dia.');
    expect(fraseDaComparacao(mes({ dias: dias(3), antes: { dias: 3, minutos: 1 } }), '2027-01-02')).toBe('Os mesmos dias do mês anterior.');
    expect(fraseDaComparacao(mes({ dias: dias(3), primeiroMes: '2026-12' }), '2026-12-10')).toBeNull();
    expect(fraseDaComparacao(mes({ primeiroMes: null }), '2026-12-10')).toBeNull();
  });

  it('monta o calendário começando no domingo', () => {
    const casas = casasDoMes(mes({ dias: [{ dia: '2026-12-02', minutos: 9 }] }));
    // 1º de dezembro de 2026 é terça.
    expect(casas.slice(0, 4)).toEqual([null, null, { dia: 1, minutos: 0 }, { dia: 2, minutos: 9 }]);
    expect(casas).toHaveLength(2 + 31);
  });

  it('anda entre a primeira prática e o mês de hoje', () => {
    expect([mesAoLado('2026-12', -1), mesAoLado('2026-12', 1), mesAoLado('2026-01', -1)]).toEqual(['2026-11', '2027-01', '2025-12']);
    expect(nomeDoMes('2026-12')).toBe('Dezembro de 2026');
  });

  it('diz o que foi praticado no dia', () => {
    expect(linhaDaPratica({ tipo: 'aula', aulaId: 'baixo-1-1', titulo: 'As quatro cordas', instrumento: 'baixo', nota: 90, minutos: 6 })).toEqual({ nome: 'As quatro cordas', detalhe: 'Aula de baixo · 6 min · nota 90' });
    expect(linhaDaPratica({ tipo: 'aula', aulaId: 'voz-1-1', titulo: 'Respirar', instrumento: 'voz', nota: 90, minutos: 6 }).detalhe).toBe('Aula de canto · 6 min · nota 90');
    expect(linhaDaPratica({ tipo: 'musica', titulo: 'Canção', inteira: true, instrumento: 'violao', nota: 80, minutos: 5 })).toEqual({ nome: 'Canção', detalhe: 'Música inteira no violão · 5 min · nota 80' });
    expect(linhaDaPratica({ tipo: 'musica', titulo: null, inteira: false, instrumento: 'guitarra', nota: 80, minutos: 5 })).toEqual({ nome: 'Música que não está mais nas suas igrejas', detalhe: 'Treino na guitarra · 5 min · nota 80' });
    expect(linhaDaPratica({ tipo: 'rapido', treino: 'pulso', nivel: 3, nota: 70, minutos: 1 })).toEqual({ nome: 'Segurar o tempo', detalhe: 'Treino rápido · nível difícil · 1 min · nota 70' });
    expect(linhaDaPratica({ tipo: 'rapido', treino: 'escalas', nivel: null, nota: 60, minutos: 2 }).detalhe).toBe('Treino rápido · 2 min · nota 60');
  });

  it('escreve o dia por extenso', () => {
    expect(nomeDoDia('2026-12-22')).toBe('Terça-feira, 22 de dezembro');
    expect(nomeDoDia('2026-11-01')).toBe('Domingo, 1 de novembro');
  });
});
