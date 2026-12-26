import { describe, expect, it } from 'vitest';
import { emFrases, melhorVoz, type VozDisponivel } from './escolher-voz';

const voz = (id: string, idioma: string, mais: Partial<VozDisponivel> = {}): VozDisponivel => ({ id, idioma, nome: id, daRede: false, melhorada: false, ...mais });

describe('escolha da voz', () => {
  const vozes = [
    voz('com.apple.eloquence.pt-BR.Rocko', 'pt-BR'),
    voz('pt-pt-x-jfb-network', 'pt_PT', { daRede: true, melhorada: true }),
    voz('pt-br-x-ptd-local', 'pt_BR', { melhorada: true }),
    voz('pt-br-x-ptd-network', 'pt-BR', { daRede: true, melhorada: true }),
    voz('es-us-x-sfb-local', 'es-US'),
    voz('es-es-x-eea-local', 'es-ES'),
  ];

  it('prefere o sotaque do Brasil e a voz mais natural', () => {
    expect(melhorVoz(vozes, 'pt')?.id).toBe('pt-br-x-ptd-network');
    expect(melhorVoz(vozes, 'pt', true)?.id).toBe('pt-br-x-ptd-local');
  });

  it('segue o idioma do app, e sem voz nele não fala', () => {
    expect(melhorVoz(vozes, 'es')?.id).toBe('es-us-x-sfb-local');
    expect(melhorVoz(vozes, 'en')).toBeNull();
  });

  it('parte o texto em frases', () => {
    expect(emFrases(['Dó, Ré e Mi. Agora você!', 'Vamos?'])).toEqual(['Dó, Ré e Mi.', 'Agora você!', 'Vamos?']);
  });
});
