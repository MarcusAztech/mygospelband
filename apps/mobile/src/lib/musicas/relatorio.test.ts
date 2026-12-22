import type { RelatorioMusicas } from '@mgb/contratos';
import { expect, it } from 'vitest';
import { autoresTocados, nomeDoArquivo, planilha, planilhaDosAutores, resumoDoRelatorio } from './relatorio';

const m = { musicaId: 'x', titulo: 'Uma', autores: ['Fulana', 'Beltrano'], origemDeclarada: 'Composição', vezes: 2, ultimaVez: '2026-12-21T01:00:00.000Z', ultimoTom: 'G' };
const r = (musicas: RelatorioMusicas['musicas']): RelatorioMusicas => ({ de: '2026-09-23T00:00:00.000Z', ate: '2026-12-22T00:00:00.000Z', cultos: 3, musicas });

it('monta a planilha com aspas, sem deixar título virar fórmula', () => {
  const linhas = planilha(r([m, { ...m, titulo: '=1+1', autores: [], ultimoTom: null, origemDeclarada: 'CD "Ao vivo"; faixa 2' }])).split('\r\n');
  expect(linhas).toEqual([
    '\uFEFFMúsica;Autores;Vezes tocada;Última vez;Tom;Origem',
    'Uma;Fulana, Beltrano;2;20/12/2026;G;Composição',
    `'=1+1;;2;20/12/2026;;"CD ""Ao vivo""; faixa 2"`, '',
  ]);
  expect(nomeDoArquivo(r([]))).toBe('musicas-tocadas-2026-09-23-a-2026-12-22.csv');
});

it('resume o período e cobra os autores que faltam', () => {
  expect(resumoDoRelatorio(r([]))).toMatch(/^Nenhuma música/);
  expect(resumoDoRelatorio(r([m]))).toBe('1 música em 3 cultos.');
  expect(resumoDoRelatorio(r([m, { ...m, autores: [] }]))).toMatch(/^2 músicas em 3 cultos\. 1 está sem autor/);
});

it('junta os autores, com a música contando para cada um', () => {
  const rel = r([m, { ...m, titulo: 'Duas', autores: ['fulána ', 'Fulana'], vezes: 3 }, { ...m, titulo: 'Sem', autores: [] }]);
  expect(autoresTocados(rel)).toEqual([
    { nome: 'Fulana', vezes: 5, titulos: ['Uma', 'Duas'] }, { nome: 'Beltrano', vezes: 2, titulos: ['Uma'] },
  ]);
  expect(planilhaDosAutores(rel).split('\r\n')[1]).toBe('Fulana;5;Uma, Duas');
});
