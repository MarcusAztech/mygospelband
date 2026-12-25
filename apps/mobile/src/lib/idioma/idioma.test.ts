import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { expect, test } from 'vitest';
import { DICIONARIO } from './dicionario';
import { escolherIdioma, traduzir } from './index';

const SRC = join(__dirname, '../..');
const marcas = (s: string) => [...new Set(s.match(/\{\d+\}/g) ?? [])].sort().join('');

/** Todo texto passado a `tr('…')` nas telas. */
function textosDoApp(): string[] {
  const achados: string[] = [];
  for (const nome of readdirSync(SRC, { recursive: true, encoding: 'utf8' })) {
    if (!/\.tsx?$/.test(nome) || /\.test\./.test(nome)) continue;
    const arvore = ts.createSourceFile(nome, readFileSync(join(SRC, nome), 'utf8'), ts.ScriptTarget.Latest, true);
    (function ver(n: ts.Node) {
      if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'tr') {
        const a = n.arguments[0];
        if (a && ts.isStringLiteralLike(a)) achados.push(a.text);
      }
      ts.forEachChild(n, ver);
    })(arvore);
  }
  return achados;
}

test('todo texto marcado tem espanhol e inglês', () => {
  expect([...new Set(textosDoApp())].filter((t) => !DICIONARIO[t])).toEqual([]);
});

test('a tradução usa os mesmos valores do português', () => {
  // Plural resolvido no próprio texto pode dispensar um valor, mas nunca inventar outro.
  const erradas = Object.entries(DICIONARIO).filter(([pt, par]) => par.some((t) => marcas(t) !== marcas(pt)));
  expect(erradas.map(([pt]) => pt)).toEqual([]);
});

test('traduz, preenche os valores e devolve o português quando não há tradução', () => {
  expect(traduzir('en', 'Hoje', [])).toBe('Today');
  expect(traduzir('es', 'E mais {0}.', [3])).toBe('Y 3 más.');
  expect(traduzir('pt', 'E mais {0}.', [false])).toBe('E mais .');
  expect(traduzir('en', 'Nome que alguém cadastrou', [])).toBe('Nome que alguém cadastrou');
});

test('sem escolha, segue o aparelho; a escolha vale sempre', () => {
  expect(['es-AR', 'en-US', 'pt-BR', 'fr-FR', null].map((a) => escolherIdioma(null, a))).toEqual(['es', 'en', 'pt', 'pt', 'pt']);
  expect(escolherIdioma('pt', 'en-US')).toBe('pt');
  expect(escolherIdioma('es', 'pt-BR')).toBe('es');
});
