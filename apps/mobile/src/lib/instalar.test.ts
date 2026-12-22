import { expect, it } from 'vitest';
import { caminhoDeInstalar } from './instalar';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14)';
const PC = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)';

it('oferece o caminho que existe em cada aparelho', () => {
  expect(caminhoDeInstalar(ANDROID, false, true)).toBe('convite');
  expect(caminhoDeInstalar(ANDROID, false, false)).toBe('menu');
  expect(caminhoDeInstalar(IPHONE, false, false)).toBe('iphone');
  expect(caminhoDeInstalar(PC, false, true)).toBe('convite');
  expect(caminhoDeInstalar(PC, false, false)).toBeNull();
});

it('some depois de instalado', () => {
  for (const ua of [IPHONE, ANDROID, PC]) expect(caminhoDeInstalar(ua, true, true)).toBeNull();
});
