import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { traduzir } from '../src/idioma/index.js';
import { MENSAGENS } from '../src/idioma/mensagens.js';

describe('idioma das mensagens', () => {
  it('troca a frase inteira e a parte que muda', () => {
    expect(traduzir('Culto não encontrado.', 'en-US')).toBe('Service not found.');
    expect(traduzir('O plano Banda ainda não abriu.', 'es-419')).toBe('El plan Banda aún no está disponible.');
  });

  it('fica em português sem pedido, em outro idioma ou sem tradução', () => {
    expect(traduzir('Culto não encontrado.', undefined)).toBe('Culto não encontrado.');
    expect(traduzir('Culto não encontrado.', 'pt-BR')).toBe('Culto não encontrado.');
    expect(traduzir('Culto não encontrado.', 'fr')).toBe('Culto não encontrado.');
    expect(traduzir('constructor', 'en')).toBe('constructor');
  });

  it('toda mensagem escrita direto numa rota tem tradução', () => {
    const faltam = ['src/rotas', 'src/servicos'].flatMap((pasta) => readdirSync(pasta, { recursive: true, encoding: 'utf8' })
      .filter((f) => f.endsWith('.ts'))
      .flatMap((f) => [...readFileSync(`${pasta}/${f}`, 'utf8').matchAll(/mensagem: '((?:[^'\\]|\\.)*)'/g)].map((m) => m[1]!.replace(/\\(.)/g, '$1'))))
      .filter((t) => !MENSAGENS[t]);
    expect([...new Set(faltam)]).toEqual([]);
  });
});
