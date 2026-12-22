import { describe, expect, it } from 'vitest';
import { avaliacoesParaEnviar, confiancaDaNota, entradaDoAparelho, esperaOuvir, MedidaDoSom, naoMeOuviu, notaQueVale, podeContestar } from './confianca';

const som = (volumes: number[]) => { const m = new MedidaDoSom(); volumes.forEach((v) => m.quadro(v)); return m; };
/** Metade silêncio, metade som. */
const toques = (piso: number, pico: number) => som(Array.from({ length: 200 }, (_, i) => (i % 2 ? piso : pico)));

describe('confiança da nota', () => {
  it('o que chega por cabo ou pela tela é certo', () => {
    expect(confiancaDaNota('midi', 'notas', som([]))).toBe('alta');
    expect(confiancaDaNota('tela', 'batida', som([]))).toBe('alta');
  });
  it('microfone com som limpo é média: ainda pode errar', () => {
    expect(confiancaDaNota('microfone', 'cordas', toques(0.002, 0.2))).toBe('media');
  });
  it('som fraco ou sala barulhenta é baixa', () => {
    expect(confiancaDaNota('microfone', 'cordas', toques(0.001, 0.012))).toBe('baixa');
    expect(confiancaDaNota('microfone', 'cordas', toques(0.05, 0.12))).toBe('baixa');
    expect(confiancaDaNota('microfone', 'cordas', som([]))).toBe('baixa');
  });
  it('voz segurada sem pausa não é barulho', () => {
    expect(confiancaDaNota('microfone', 'cantar', toques(0.1, 0.15))).toBe('media');
  });
  it('reconhece a entrada pelo nome do aparelho', () => {
    expect(['midi:Yamaha', 'microfone', 'tela', 'outro-afinador', undefined].map(entradaDoAparelho)).toEqual(['midi', 'microfone', 'tela', null, null]);
  });
});

describe('toquei certo', () => {
  const a = { tipo: 'cordas' as const, nota: 40, entrada: 'microfone' as const, confianca: 'baixa' as const, contestada: null };
  it('a nota contestada vale o mínimo para passar, e nunca abaixa', () => {
    expect(notaQueVale(a)).toBe(40);
    expect(notaQueVale({ ...a, contestada: 'nao_ouviu' })).toBe(70);
    expect(notaQueVale({ ...a, nota: 85, contestada: 'outro' })).toBe(85);
    expect(notaQueVale(null)).toBeNull();
  });
  it('só faz sentido contestar o que o app avaliou e não deu 100', () => {
    expect(podeContestar(a)).toBe(true);
    expect(podeContestar({ ...a, nota: 100 })).toBe(false);
    expect(podeContestar({ ...a, entrada: null })).toBe(false);
  });
  it('envia só o que o app avaliou', () => {
    expect(avaliacoesParaEnviar([a, null, { ...a, entrada: null }])).toEqual([a]);
  });
});

describe('quando o app fica esperando', () => {
  it('nas cordas, quem não é ouvido pode seguir com o mínimo', () => {
    expect(naoMeOuviu('cordas')).toEqual({ tipo: 'cordas', nota: 0, entrada: 'microfone', confianca: 'baixa', contestada: 'nao_ouviu' });
    expect(notaQueVale(naoMeOuviu('cifras'))).toBe(70);
    expect([esperaOuvir('cordas', 'microfone'), esperaOuvir('cordas', 'tela'), esperaOuvir('batida', 'microfone')]).toEqual([true, false, false]);
  });
});
