import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { PLANO_INDIVIDUAL, PLANOS, reais } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { BASE, montar } from '../src/html.js';
import { PAGINAS } from '../src/paginas.js';

const paginas = PAGINAS.map((p) => ({ ...p, html: montar(p) }));
const GERADOS = ['site.css', 'fredoka.woff2', 'nunito.woff2'];

describe('site de apresentação', () => {
  it.each(paginas)('"$titulo" tem um só título principal, descrição e nada escrito dentro do HTML', ({ html, descricao }) => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(descricao.length).toBeLessThanOrEqual(160);
    // A política de conteúdo da API só aceita arquivos da mesma origem.
    expect(html).not.toMatch(/<script|<style|\sstyle="|\son[a-z]+="/);
    expect(html).not.toMatch(/src="https?:/);
  });

  it('todo link e arquivo do próprio site existe', () => {
    const existentes = new Set(PAGINAS.map((p) => `${BASE}/${p.caminho ? `${p.caminho}/` : ''}`));
    for (const { html, titulo } of paginas) {
      for (const [, alvo] of html.matchAll(/(?:href|src)="(\/site[^"#]*)"/g)) {
        const arquivo = alvo!.slice(BASE.length + 1);
        const ok = existentes.has(alvo!) || GERADOS.includes(arquivo) || existsSync(join(import.meta.dirname, '../public', arquivo));
        expect(ok, `${alvo} em "${titulo}"`).toBe(true);
      }
      for (const [, id] of html.matchAll(/href="#([^"]+)"/g)) expect(html).toContain(`id="${id}"`);
    }
  });

  it('a página de planos mostra o preço que a cobrança usa', () => {
    const html = paginas.find((p) => p.caminho === 'planos')!.html;
    for (const p of [PLANO_INDIVIDUAL, ...PLANOS]) {
      expect(html).toContain(`${p.nome}<`);
      expect(html).toContain(reais(p.centavos));
    }
  });
});
