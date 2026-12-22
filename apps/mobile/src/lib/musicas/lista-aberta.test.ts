import { expect, it } from 'vitest';
import type { ItemRascunho } from '../repertorio';
import { esquecerAbertas, fecharAberta, guardarAberta, retomarAberta } from './lista-aberta';

const itens: ItemRascunho[] = [{ musicaId: 'm', titulo: 'Uma', tom: 'G', versaoId: null, cantaId: null, recado: '' }];

it('retoma só no mesmo culto e enquanto o salvo não mudou', () => {
  guardarAberta('c1', '[]', itens);
  expect(retomarAberta('c1', '[]')).toBe(itens);
  expect(retomarAberta('c1', '[outra]')).toBeNull();
  expect(retomarAberta('c2', '[]')).toBeNull();
  fecharAberta('c1');
  expect(retomarAberta('c1', '[]')).toBeNull();
  guardarAberta('c1', '[]', itens);
  esquecerAbertas();
  expect(retomarAberta('c1', '[]')).toBeNull();
});
