import type { Aula, Trilha } from '@mgb/contratos';
import { aulasBaixo } from './baixo.js';
import { aulasBateria } from './bateria.js';
import { aulasGuitarra } from './guitarra.js';
import { aulasViolao } from './violao.js';

/*
 * Conteúdo das trilhas (licença CC BY-SA 4.0, como as demais aulas do projeto).
 * Os ids das aulas são estáveis: o progresso de cada pessoa é guardado por eles.
 * Notas em número MIDI: 60 = Dó central (C4), 62 = Ré, 64 = Mi, 65 = Fá, 67 = Sol, 69 = Lá, 71 = Si.
 */

const C = 60, D = 62, E = 64, F = 65, G = 67, A = 69, B = 71, C5 = 72;

const aulasTeclado: Aula[] = [
  {
    id: 'teclado-1-1', titulo: 'Onde fica o Dó', minutos: 5,
    teoria: [
      'As teclas pretas vêm em grupos de duas e de três. O Dó é a tecla branca logo à esquerda do grupo de duas pretas.',
      'O Dó do meio do teclado se chama Dó central. É dele que a gente parte em quase tudo no louvor.',
    ],
    dica: 'Procure o grupo de duas pretas. O Dó está sempre do lado esquerdo dele. Sempre.',
    exercicios: [
      { id: 'a', tipo: 'notas', instrucao: 'Toque o Dó central.', notas: [C] },
      { id: 'b', tipo: 'notas', instrucao: 'Agora o Dó de cima (uma oitava acima) e volte ao central.', notas: [C5, C] },
    ],
  },
  {
    id: 'teclado-1-2', titulo: 'As cinco primeiras notas', minutos: 6,
    teoria: [
      'Depois do Dó vêm Ré, Mi, Fá e Sol, cada uma na tecla branca seguinte.',
      'Na mão direita, polegar no Dó (dedo 1) e cada dedo numa tecla: é a posição de cinco dedos.',
    ],
    dica: 'Não olhe para cada tecla. Deixe os dedos parados em cima das cinco e só aperte.',
    exercicios: [
      { id: 'a', tipo: 'notas', instrucao: 'Suba: Dó, Ré, Mi, Fá, Sol.', notas: [C, D, E, F, G] },
      { id: 'b', tipo: 'notas', instrucao: 'Desça: Sol, Fá, Mi, Ré, Dó.', notas: [G, F, E, D, C] },
    ],
  },
  {
    id: 'teclado-1-3', titulo: 'A escala de Dó maior', minutos: 8,
    teoria: [
      'A escala de Dó maior usa só as teclas brancas, de um Dó até o próximo: Dó, Ré, Mi, Fá, Sol, Lá, Si, Dó.',
      'Para caber em uma mão, o polegar passa por baixo depois do Mi (dedilhado 1-2-3-1-2-3-4-5).',
    ],
    dica: 'A passagem do polegar é onde todo mundo tropeça. Vá devagar. Ninguém está cronometrando.',
    exercicios: [
      { id: 'a', tipo: 'notas', instrucao: 'Toque a escala subindo.', notas: [C, D, E, F, G, A, B, C5] },
      { id: 'b', tipo: 'notas', instrucao: 'Agora descendo.', notas: [C5, B, A, G, F, E, D, C] },
    ],
  },
  {
    id: 'teclado-2-1', titulo: 'Seu primeiro acorde: Dó', minutos: 6,
    teoria: [
      'Um acorde é um grupo de notas tocadas juntas. O acorde de Dó maior (C na cifra) é Dó, Mi e Sol.',
      'Pule uma tecla branca entre cada nota: 1ª, 3ª e 5ª da escala.',
    ],
    dica: 'Aperte as três ao mesmo tempo, como se fosse uma só. Se uma chegar antes, eu percebo.',
    exercicios: [
      { id: 'a', tipo: 'acorde', instrucao: 'Toque o acorde de Dó (C).', nome: 'C', notas: [C, E, G] },
    ],
  },
  {
    id: 'teclado-2-2', titulo: 'Sol, Lá menor e Fá', minutos: 8,
    teoria: [
      'Com a mesma forma (pula uma, pula uma) você monta outros acordes: Sol (G) é Sol, Si e Ré; Lá menor (Am) é Lá, Dó e Mi; Fá (F) é Fá, Lá e Dó.',
      'Esses quatro acordes (C, G, Am, F) tocam uma quantidade enorme de músicas de louvor.',
    ],
    dica: 'Para Lá menor e Fá, use a inversão perto do Dó central. A mão quase não precisa andar.',
    exercicios: [
      { id: 'a', tipo: 'acorde', instrucao: 'Toque Sol (G): Sol, Si, Ré.', nome: 'G', notas: [G - 12, B - 12, D] },
      { id: 'b', tipo: 'acorde', instrucao: 'Toque Lá menor (Am): Lá, Dó, Mi.', nome: 'Am', notas: [A - 12, C, E] },
      { id: 'c', tipo: 'acorde', instrucao: 'Toque Fá (F): Fá, Lá, Dó.', nome: 'F', notas: [F - 12, A - 12, C] },
    ],
  },
  {
    id: 'teclado-2-3', titulo: 'A progressão do louvor', minutos: 10,
    teoria: [
      'C, G, Am e F em sequência é a progressão I–V–vi–IV. Ela aparece em muitas músicas congregacionais.',
      'Troque de acorde sem soltar tudo: mantenha a nota que se repete e mova só as outras.',
    ],
    dica: 'Se a troca demorar, tudo bem. Hoje é para acertar as notas; a velocidade vem com os dias.',
    exercicios: [
      { id: 'a', tipo: 'progressao', instrucao: 'Toque C, G, Am e F, um depois do outro.', acordes: [
        { nome: 'C', notas: [C, E, G] }, { nome: 'G', notas: [G - 12, B - 12, D] },
        { nome: 'Am', notas: [A - 12, C, E] }, { nome: 'F', notas: [F - 12, A - 12, C] },
      ] },
    ],
  },
  {
    id: 'teclado-3-1', titulo: 'Tocar no tempo', minutos: 6,
    teoria: [
      'Banda boa é banda junta. O metrônomo marca o pulso; você toca exatamente em cima dele.',
      'Conte em voz alta: um, dois, três, quatro. Ajuda mais do que parece.',
    ],
    dica: 'Se você adiantar, eu vou dizer. Adiantar é o erro mais comum de quem está nervoso.',
    exercicios: [
      { id: 'a', tipo: 'ritmo', instrucao: 'Toque o Dó a cada clique, por 8 batidas.', nota: C, bpm: 70, batidas: 8 },
      { id: 'b', tipo: 'ritmo', instrucao: 'Mais rápido: 90 batidas por minuto.', nota: C, bpm: 90, batidas: 8 },
    ],
  },
];

// Voz: alvos em Dó 3 (48) para caber na maioria das vozes; o app aceita a mesma nota uma oitava acima.
const aulasVoz: Aula[] = [
  {
    id: 'voz-1-1', titulo: 'Sua nota confortável', minutos: 4,
    teoria: [
      'Antes de cantar certo, a gente acha onde sua voz fica à vontade. Respire pela barriga, ombros soltos.',
      'Cante um "uuu" numa altura que não force, e segure firme por alguns segundos.',
    ],
    dica: 'Não precisa ser bonito. Precisa ser firme. Eu escuto se a nota balança.',
    exercicios: [
      { id: 'a', tipo: 'cantar', instrucao: 'Cante e segure o Dó que você vai ouvir.', notas: [48], toleranciaCents: 50, segundosPorNota: 2 },
    ],
  },
  {
    id: 'voz-1-2', titulo: 'Dó, Ré, Mi', minutos: 6,
    teoria: [
      'Agora três notas em degraus: Dó, Ré e Mi. Cada degrau é um passo pequeno, sem pular.',
      'Ouça a nota, imagine ela na cabeça e só então cante.',
    ],
    dica: 'Quem desafina quase sempre canta antes de ouvir por dentro. Escute primeiro.',
    exercicios: [
      { id: 'a', tipo: 'cantar', instrucao: 'Cante Dó, Ré e Mi.', notas: [48, 50, 52], toleranciaCents: 50, segundosPorNota: 1.5 },
      { id: 'b', tipo: 'cantar', instrucao: 'Agora descendo: Mi, Ré, Dó.', notas: [52, 50, 48], toleranciaCents: 50, segundosPorNota: 1.5 },
    ],
  },
  {
    id: 'voz-1-3', titulo: 'Até o Sol', minutos: 6,
    teoria: ['Mais dois degraus: Fá e Sol. Cinco notas seguidas, como no teclado.'],
    dica: 'No Fá muita gente sobe demais. Ele está pertinho do Mi.',
    exercicios: [
      { id: 'a', tipo: 'cantar', instrucao: 'Cante Dó, Ré, Mi, Fá, Sol.', notas: [48, 50, 52, 53, 55], toleranciaCents: 40, segundosPorNota: 1.2 },
    ],
  },
];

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
    descricao: 'Do Dó central à progressão que toca metade do repertório. Precisa de um teclado com USB (MIDI).',
    modulos: modulos(aulasTeclado, 'teclado', ['Conhecendo o teclado', 'Primeiros acordes', 'Tocar no tempo']),
  },
  {
    id: 'voz', instrumento: 'voz', entrada: 'microfone',
    titulo: 'Canto: afinação',
    descricao: 'Afinar a voz nota por nota, com o microfone do celular ou do computador.',
    modulos: modulos(aulasVoz, 'voz', ['Primeiras notas']),
  },
  {
    id: 'violao', instrumento: 'violao', entrada: 'microfone',
    titulo: 'Violão para o louvor',
    descricao: 'De afinar as cordas a acompanhar a congregação com batida firme. O app ouve seu violão pelo microfone.',
    modulos: modulos(aulasViolao, 'violao', ['Conhecendo o violão', 'Acordes do louvor', 'Batida e troca no tempo']),
  },
  {
    id: 'guitarra', instrumento: 'guitarra', entrada: 'microfone',
    titulo: 'Guitarra na banda',
    descricao: 'Power chords, pentatônica e o lugar da guitarra na banda. Toque perto do microfone, com som limpo.',
    modulos: modulos(aulasGuitarra, 'guitarra', ['Primeiras notas', 'Power chords', 'Base e solo']),
  },
  {
    id: 'baixo', instrumento: 'baixo', entrada: 'microfone',
    titulo: 'Baixo: a base da banda',
    descricao: 'Tocar a nota certa do acorde, junto com o bumbo. Use o amplificador perto do microfone.',
    modulos: modulos(aulasBaixo, 'baixo', ['Cordas soltas e primeiras casas', 'A nota do acorde', 'Linhas de baixo']),
  },
  {
    id: 'bateria', instrumento: 'bateria', entrada: 'bateria',
    titulo: 'Bateria no tempo',
    descricao: 'Da primeira levada às variações do culto. Use bateria eletrônica (USB), a tela ou o teclado do computador.',
    modulos: modulos(aulasBateria, 'bateria', ['Mãos e pé no tempo', 'A levada básica', 'Variações e viradas']),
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
