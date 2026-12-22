import type { Musica } from '@mgb/contratos';
import { daIgrejaPrimeiro, simples } from './dados';

/** Compara nomes de música escritos por pessoas diferentes. Sem React, para poder testar. */

/** Daqui para cima vale perguntar se é a mesma. */
export const PARECIDA = 0.72;
/** Daqui para cima costuma ser só erro de digitação. */
export const QUASE_IGUAL = 0.88;

/** Só letras e números, sem "(Ao vivo)" nem pontuação. Nome que é só parênteses fica inteiro. */
export function chaveDoNome(titulo: string): string {
  const limpo = (t: string) => simples(t).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  return limpo(titulo.replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')) || limpo(titulo);
}

/** Quantas letras é preciso trocar, tirar ou pôr para um texto virar o outro. */
function distancia(a: string, b: string): number {
  let linha = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const nova = [i];
    for (let j = 1; j <= b.length; j++) nova[j] = Math.min(linha[j]! + 1, nova[j - 1]! + 1, linha[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    linha = nova;
  }
  return linha[b.length]!;
}

const numeros = (t: string) => (t.match(/\d+/g) ?? []).join();

/** De 0 a 1. Um nome que é o começo do outro ("Grande é o Senhor" e "Grande é o Senhor e mui digno") vale como parecido, nunca como certo. */
export function semelhanca(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  // "Salmo 23" e "Salmo 24" são outras músicas.
  if (numeros(a) !== numeros(b)) return 0;
  const maior = Math.max(a.length, b.length);
  const menor = Math.min(a.length, b.length);
  if (menor >= 4 && (`${a} `.startsWith(`${b} `) || `${b} `.startsWith(`${a} `))) return 0.8;
  // Mesmo trocando só o que falta, não chega: evita a conta comprida.
  if (menor / maior < PARECIDA) return 0;
  return 1 - distancia(a, b) / maior;
}

/** As músicas com o mesmo nome ou quase, da mais parecida para a menos, até três. */
export function parecidasCom(titulo: string, lista: Musica[]): Musica[] {
  const k = chaveDoNome(titulo);
  // Com duas letras digitadas tudo parece com tudo.
  if (k.length < 3) return [];
  return daIgrejaPrimeiro(lista).map((musica) => ({ musica, nota: semelhanca(k, chaveDoNome(musica.titulo)) }))
    
    // 0,8 é "um é o começo do outro": com poucas letras digitadas, seria aviso demais.
    .filter((o) => o.nota > 0.8 || (o.nota === 0.8 && k.length >= 10)).sort((a, b) => b.nota - a.nota).slice(0, 3).map((o) => o.musica);
}

/** Pares de nomes quase iguais, para a liderança conferir. Nome curto fica fora: "Santo" e "Canto" diferem em uma letra. */
export function quaseIguais(lista: Musica[]): [Musica, Musica][] {
  const nomes = lista.map((musica) => ({ musica, chave: chaveDoNome(musica.titulo) })).filter((n) => n.chave.length >= 8);
  const pares: [Musica, Musica][] = [];
  nomes.forEach((a, i) => {
    for (let j = i + 1; j < nomes.length; j++) {
      const b = nomes[j]!;
      // Só a música da igreja pode ser juntada em outra.
      if (a.musica.camada !== 'igreja' && b.musica.camada !== 'igreja') continue;
      if (a.chave === b.chave || Math.min(a.chave.length, b.chave.length) / Math.max(a.chave.length, b.chave.length) < QUASE_IGUAL) continue;
      if (semelhanca(a.chave, b.chave) >= QUASE_IGUAL) pares.push([a.musica, b.musica]);
    }
  });
  return pares;
}
