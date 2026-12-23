import type { Culto, Letra } from '@mgb/contratos';
import { expect, it } from 'vitest';
import { faltaNoRepertorio, proximoComMusicas } from './falta-no-culto';

const agora = new Date('2026-12-22T12:00:00Z');
const item = (titulo: string, tom: string | null, versao: object | null) => ({ musicaId: titulo, titulo, tom, versao });
const culto = (id: string, data: string, repertorio: object[] = []) => ({ id, data, repertorio }) as unknown as Culto;

it('diz o que falta em cada música e não cita as que estão prontas', () => {
  const c = culto('c', '2026-12-25T22:00:00Z', [
    item('Pronta', null, { id: 'a', tom: 'G' }), item('Só nome', null, null), item('Sem letra', 'D', { id: 'b', tom: null }),
    item('Letra retirada', null, { id: 'r', tom: null }),
  ]);
  const letras = [{ versaoId: 'a', conteudo: 'Letra' }, { versaoId: 'r', conteudo: null }] as Letra[];
  expect(faltaNoRepertorio(c, letras).map((f) => [f.titulo, f.texto, f.onde])).toEqual([
    ['Só nome', 'Falta a versão e o tom', 'culto'], ['Sem letra', 'Falta a letra', 'musica'], ['Letra retirada', 'Falta o tom e a letra', 'culto'],
  ]);
});

it('pega o próximo culto que já tem músicas, em até duas semanas', () => {
  const m = [item('Uma', 'G', null)];
  const lista = [culto('longe', '2027-01-20T22:00:00Z', m), culto('depois', '2026-12-30T22:00:00Z', m), culto('vazio', '2026-12-23T22:00:00Z'), culto('passou', '2026-12-21T22:00:00Z', m)];
  expect(proximoComMusicas(lista, agora)?.id).toBe('depois');
  expect(proximoComMusicas(lista.slice(0, 1), agora)).toBeNull();
});

it('avisa que a letra não segue o arranjo, e leva à música', () => {
  const c = culto('c', '2026-12-25T22:00:00Z', [item('Fora da ordem', 'G', { id: 'a', tom: null })]);
  const letras = [{ versaoId: 'a', conteudo: 'Letra', foraDoArranjo: ['Ponte'] }] as unknown as Letra[];
  expect(faltaNoRepertorio(c, letras).map((f) => [f.texto, f.onde])).toEqual([['Falta pôr no mapa da versão: Ponte', 'musica']]);
});
