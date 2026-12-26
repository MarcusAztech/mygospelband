import type { Aula, Trilha } from '@mgb/contratos';
import { aulasBaixo } from './baixo.js';
import { aulasBateria } from './bateria.js';
import { aulasGuitarra } from './guitarra.js';
import { aulasTeclado } from './teclado.js';
import { aulasVoz } from './voz.js';
import { aulasViolao } from './violao.js';

/*
 * Conteúdo das trilhas (licença CC BY-SA 4.0, como as demais aulas do projeto).
 * Os ids das aulas são estáveis: o progresso de cada pessoa é guardado por eles.
 */

function modulos(aulas: Aula[], prefixo: string, titulos: string[]) {
  return titulos.map((titulo, i) => ({
    id: `${prefixo}-${i + 1}`,
    titulo,
    nivel: i + 1,
    aulas: aulas.filter((a) => a.id.startsWith(`${prefixo}-${i + 1}-`)).map(({ id, titulo, minutos }) => ({ id, titulo, minutos })),
  }));
}

export const TRILHAS: Trilha[] = [
  {
    id: 'teclado', instrumento: 'teclado', entrada: 'midi',
    titulo: 'Teclado para o louvor',
    descricao: 'Do jeito de sentar a acompanhar com as duas mãos, no tempo e em 6/8. Precisa de um teclado com USB (MIDI).',
    modulos: modulos(aulasTeclado, 'teclado', ['O piano e as mãos', 'Primeiros acordes', 'Acompanhar no tempo', 'No culto', 'Com a banda', 'Quatro por tempo', 'Tons menores', 'Acordes de quatro notas']),
  },
  {
    id: 'voz', instrumento: 'voz', entrada: 'microfone',
    titulo: 'Canto: da afinação às três vozes',
    descricao: 'Afinar nota por nota, cantar frases de memória e segurar a segunda voz, com o microfone do celular ou do computador.',
    modulos: modulos(aulasVoz, 'voz', ['Primeiras notas', 'Escala, saltos e frases', 'Segunda voz', 'No culto', 'Com a banda', 'Tons menores e três vozes', 'Conduzir o canto']),
  },
  {
    id: 'violao', instrumento: 'violao', entrada: 'microfone',
    titulo: 'Violão para o louvor',
    descricao: 'De afinar as cordas a acompanhar a congregação com batida firme. O app ouve seu violão pelo microfone.',
    modulos: modulos(aulasViolao, 'violao', ['Conhecendo o violão', 'Acordes do louvor', 'Batida e troca no tempo', 'No culto', 'Com a banda', 'Quatro por tempo', 'Tons menores']),
  },
  {
    id: 'guitarra', instrumento: 'guitarra', entrada: 'microfone',
    titulo: 'Guitarra na banda',
    descricao: 'Power chords, pentatônica e o lugar da guitarra na banda. Toque perto do microfone, com som limpo.',
    modulos: modulos(aulasGuitarra, 'guitarra', ['Primeiras notas', 'Power chords', 'Base e solo', 'No culto', 'Com a banda', 'Quatro por tempo', 'Tons menores']),
  },
  {
    id: 'baixo', instrumento: 'baixo', entrada: 'microfone',
    titulo: 'Baixo: a base da banda',
    descricao: 'Tocar a nota certa do acorde, junto com o bumbo. Use o amplificador perto do microfone.',
    modulos: modulos(aulasBaixo, 'baixo', ['Cordas soltas e primeiras casas', 'A nota do acorde', 'Linhas de baixo', 'No culto', 'Com a banda', 'Quatro por tempo', 'Tons menores']),
  },
  {
    id: 'bateria', instrumento: 'bateria', entrada: 'bateria',
    titulo: 'Bateria no tempo',
    descricao: 'Da primeira levada às variações do culto. Use bateria eletrônica (USB), a tela ou o teclado do computador.',
    modulos: modulos(aulasBateria, 'bateria', ['Mãos e pé no tempo', 'A levada básica', 'Variações e viradas', 'No culto', 'Com a banda', 'Quatro por tempo', 'O 6/8 por dentro']),
  },
];

const AULAS = new Map([...aulasTeclado, ...aulasVoz, ...aulasViolao, ...aulasGuitarra, ...aulasBaixo, ...aulasBateria].map((a) => [a.id, a]));

export function buscarAula(id: string): Aula | undefined {
  return AULAS.get(id);
}

/**
 * Nível sugerido pelo nivelamento curto: 1 começa do zero, 2 já conhece as notas, 3 já toca acordes no tempo.
 * O nível aponta o módulo de entrada; a pessoa pode voltar a qualquer aula.
 */
export function nivelSugerido(r: { experiencia: string; leCifra?: boolean; tocaComMetronomo?: boolean; tocaNoCulto: boolean }): 1 | 2 | 3 {
  // Na bateria, manter o tempo com o metrônomo pesa o que a cifra pesa nos outros instrumentos.
  const base = r.leCifra || r.tocaComMetronomo;
  if (r.experiencia === 'nunca') return 1;
  if (r.tocaNoCulto && base && (r.experiencia === '1_a_3_anos' || r.experiencia === 'mais_de_3_anos')) return 3;
  if (base || r.tocaNoCulto || r.experiencia !== 'menos_de_1_ano') return 2;
  return 1;
}
