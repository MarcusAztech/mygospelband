import { describe, expect, it } from 'vitest';
import { DICIONARIO } from '../src/conteudo/dicionario.js';
import { provasDe } from '../src/conteudo/prova.js';
import { TREINO_DA_AULA } from '../src/conteudo/treino-da-aula.js';
import { buscarAula, TRILHAS } from '../src/conteudo/trilhas.js';
import { AULAS } from '../src/idioma/aulas.js';
import { traduzirAulas } from '../src/idioma/index.js';

/** Tudo o que as rotas de aula escrevem em português (os ids e códigos não têm espaço nem acento). */
function frases(valor: unknown, campo = '', achadas: string[] = []): string[] {
  if (typeof valor === 'string') {
    if (['titulo', 'descricao', 'teoria', 'texto', 'dica', 'instrucao', 'motivo'].includes(campo) || (campo === 'nome' && /\s|[à-ú]/i.test(valor))) achadas.push(valor);
  } else if (Array.isArray(valor)) valor.forEach((v) => frases(v, campo, achadas));
  else if (valor && typeof valor === 'object') Object.entries(valor).forEach(([k, v]) => frases(v, k, achadas));
  return achadas;
}

describe('idioma das aulas', () => {
  it('toda frase de aula tem tradução', () => {
    const aulas = TRILHAS.flatMap((t) => t.modulos.flatMap((m) => m.aulas.map((a) => buscarAula(a.id))));
    const provas = TRILHAS.map((t) => provasDe(t.instrumento));
    const faltam = frases([TRILHAS, aulas, provas, Object.values(TREINO_DA_AULA)]).filter((f) => !Object.hasOwn(AULAS, f));
    expect([...new Set(faltam)]).toEqual([]);
  });

  it('todo verbete do dicionário tem tradução', () => {
    const textos = DICIONARIO.flatMap((t) => [t.termo, ...t.outros, t.texto, ...(t.som ? [t.som.legenda] : [])]);
    expect([...new Set(textos.filter((f) => !Object.hasOwn(AULAS, f)))]).toEqual([]);
  });

  it('traduz uma cópia e deixa o original em português', () => {
    const aula = buscarAula('teclado-1-1')!;
    const antes = aula.titulo;
    const traduzida = traduzirAulas(aula, 1, true) as typeof aula;
    expect(traduzida.titulo).toBe(AULAS[antes]![1]);
    expect(traduzida.id).toBe(aula.id);
    expect(aula.titulo).toBe(antes);
  });

  it('fora das rotas de aula, só mexe no item que aponta para uma aula', () => {
    const titulo = buscarAula('teclado-1-1')!.titulo;
    const resposta = { itens: [{ titulo, musicaId: 'x' }, { titulo, aulaId: 'teclado-1-1', motivo: 'Esta música tem C e D.' }] };
    expect(traduzirAulas(resposta, 0, false)).toEqual({
      itens: [{ titulo, musicaId: 'x' }, { titulo: AULAS[titulo]![0], aulaId: 'teclado-1-1', motivo: 'Esta canción tiene C y D.' }],
    });
  });
});
