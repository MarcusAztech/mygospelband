import type { Aula } from '@mgb/contratos';

// Voz: alvos em Dó 3 (48) para caber na maioria das vozes; o app aceita a mesma nota uma oitava acima.
export const aulasVoz: Aula[] = [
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
  {
    id: 'voz-2-1', titulo: 'A escala inteira', minutos: 7,
    teoria: [
      'De um Dó até o próximo são oito notas: Dó, Ré, Mi, Fá, Sol, Lá, Si, Dó.',
      'Os degraus não são iguais. De Mi para Fá e de Si para Dó o passo é a metade dos outros.',
    ],
    dica: 'No Si, quase todo mundo para antes da hora. Suba até ele querer virar Dó.',
    exercicios: [
      { id: 'a', tipo: 'cantar', instrucao: 'Suba a escala de Dó.', notas: [48, 50, 52, 53, 55, 57, 59, 60], toleranciaCents: 45, segundosPorNota: 1 },
      { id: 'b', tipo: 'cantar', instrucao: 'Agora desça.', notas: [60, 59, 57, 55, 53, 52, 50, 48], toleranciaCents: 45, segundosPorNota: 1 },
    ],
  },
  {
    id: 'voz-2-2', titulo: 'Saltos do acorde', minutos: 7,
    teoria: [
      'Melodia não anda só de degrau em degrau. Ela salta, e quase sempre para uma nota do acorde.',
      'No acorde de Dó, os saltos são Dó, Mi e Sol. Imagine a nota de chegada antes de sair da outra.',
    ],
    dica: 'Não escorregue até a nota. Pule e caia em cima dela.',
    exercicios: [
      { id: 'a', tipo: 'cantar', instrucao: 'Cante o acorde de Dó: Dó, Mi, Sol, Mi, Dó.', notas: [48, 52, 55, 52, 48], toleranciaCents: 45, segundosPorNota: 1.2 },
      { id: 'b', tipo: 'cantar', instrucao: 'Salto maior: Dó, Sol, Dó.', notas: [48, 55, 48], toleranciaCents: 45, segundosPorNota: 1.2 },
    ],
  },
  {
    id: 'voz-2-3', titulo: 'Ouvir a frase e repetir', minutos: 7,
    teoria: [
      'No ensaio, o líder canta uma frase e você repete. É treino de memória tanto quanto de voz.',
      'Aqui você ouve a frase inteira uma vez. Depois canta sozinho, uma nota atrás da outra.',
    ],
    dica: 'Enquanto ouve, cante por dentro. Quem só espera a vez esquece a terceira nota.',
    exercicios: [
      { id: 'a', tipo: 'cantar', instrucao: 'Ouça e repita: Dó, Ré, Mi, Ré, Dó.', notas: [48, 50, 52, 50, 48], toleranciaCents: 50, segundosPorNota: 1, referencia: 'frase' },
      { id: 'b', tipo: 'cantar', instrucao: 'Ouça e repita: Sol, Mi, Fá, Ré, Dó.', notas: [55, 52, 53, 50, 48], toleranciaCents: 50, segundosPorNota: 1, referencia: 'frase' },
    ],
  },
  {
    id: 'voz-3-1', titulo: 'Segurar a sua nota', minutos: 7,
    teoria: [
      'Segunda voz é cantar outra nota enquanto a melodia segue o caminho dela. O difícil não é a nota: é não ir atrás dos outros.',
      'Comece parado. Você segura o Sol enquanto a melodia se mexe embaixo.',
    ],
    dica: 'Fone de ouvido, um lado só. Com o outro ouvido você se escuta.',
    exercicios: [
      { id: 'a', tipo: 'cantar', instrucao: 'Segure o Sol. A melodia canta Dó, Ré e Mi.', notas: [55, 55, 55], melodia: [48, 50, 52], toleranciaCents: 45, segundosPorNota: 2 },
    ],
  },
  {
    id: 'voz-3-2', titulo: 'A terça de cima', minutos: 8,
    teoria: [
      'A segunda voz mais comum no louvor é a terça: conte três notas a partir da melodia, incluindo a dela. Melodia no Dó, você no Mi.',
      'Quando a melodia anda, você anda junto, sempre à mesma distância na escala.',
    ],
    dica: 'Se a sua voz sumiu no meio da outra, você está cantando a mesma nota. Volte para a sua.',
    exercicios: [
      { id: 'a', tipo: 'cantar', instrucao: 'Ouça a sua nota e cante junto com a melodia: Mi, Fá, Sol.', notas: [52, 53, 55], melodia: [48, 50, 52], toleranciaCents: 45, segundosPorNota: 1.8 },
      { id: 'b', tipo: 'cantar', instrucao: 'Descendo: Sol, Fá, Mi.', notas: [55, 53, 52], melodia: [52, 50, 48], toleranciaCents: 45, segundosPorNota: 1.8 },
    ],
  },
  {
    id: 'voz-3-3', titulo: 'Achar a terça sozinho', minutos: 8,
    teoria: [
      'No culto ninguém toca a sua nota antes. Você ouve a melodia e encontra a sua.',
      'Suba dois degraus por dentro a partir da nota da melodia. Chegou na terça, cante. Para a terça de baixo, desça dois.',
    ],
    dica: 'Agora eu não toco a sua nota. Você tem um segundo para achar. Respire e confie.',
    exercicios: [
      { id: 'a', tipo: 'cantar', instrucao: 'A melodia canta Dó, Ré e Mi. Você canta a terça de cima.', notas: [52, 53, 55], melodia: [48, 50, 52], toleranciaCents: 50, segundosPorNota: 1.8, referencia: 'nenhuma' },
      { id: 'b', tipo: 'cantar', instrucao: 'Terça de baixo: a melodia canta Dó, Si e Lá; você, Lá, Sol e Fá.', notas: [57, 55, 53], melodia: [60, 59, 57], toleranciaCents: 50, segundosPorNota: 1.8, referencia: 'nenhuma' },
    ],
  },
  {
    id: 'voz-4-1', titulo: 'Aquecer subindo de meio em meio tom', minutos: 7,
    teoria: [
      'Aquecimento é o mesmo desenho cantado em alturas diferentes. Aqui ele sobe meio tom por vez: em Dó, em Dó# e em Ré.',
      'Mantenha a voz leve. Aquecer não é cantar forte, é acordar.',
    ],
    dica: 'Doeu ou apertou a garganta, pare. Voz não é músculo para vencer no grito.',
    exercicios: [
      { id: 'a', tipo: 'cantar', instrucao: 'Em Dó: Dó, Mi, Sol, Mi, Dó.', notas: [48, 52, 55, 52, 48], toleranciaCents: 45, segundosPorNota: 1 },
      { id: 'b', tipo: 'cantar', instrucao: 'Meio tom acima.', notas: [49, 53, 56, 53, 49], toleranciaCents: 45, segundosPorNota: 1 },
      { id: 'c', tipo: 'cantar', instrucao: 'Mais meio tom: Ré, Fá#, Lá, Fá#, Ré.', notas: [50, 54, 57, 54, 50], toleranciaCents: 45, segundosPorNota: 1 },
    ],
  },
  {
    id: 'voz-4-2', titulo: 'Maior e menor na voz', minutos: 8,
    teoria: [
      'A diferença entre um acorde maior e um menor é uma nota só, a do meio, meio tom mais baixa. Em Ré maior é Fá#; em Ré menor é Fá.',
      'Quem canta a terça errada muda a cor da música inteira.',
    ],
    dica: 'Cante os dois seguidos até ouvir a diferença sem pensar no nome.',
    exercicios: [
      { id: 'a', tipo: 'cantar', instrucao: 'Ré maior: Ré, Fá#, Lá, Fá#, Ré.', notas: [50, 54, 57, 54, 50], toleranciaCents: 45, segundosPorNota: 1.2 },
      { id: 'b', tipo: 'cantar', instrucao: 'Ré menor: Ré, Fá, Lá, Fá, Ré.', notas: [50, 53, 57, 53, 50], toleranciaCents: 45, segundosPorNota: 1.2 },
    ],
  },
  {
    id: 'voz-4-3', titulo: 'Frases mais longas de memória', minutos: 8,
    teoria: [
      'No culto você não lê nota: ouve, guarda e canta. Frases longas ficam mais fáceis se você juntar as notas em grupos.',
      'Respire antes da frase, não no meio dela.',
    ],
    dica: 'Perdeu uma nota? Pegue a próxima. Parar para consertar é pior que errar.',
    exercicios: [
      { id: 'a', tipo: 'cantar', instrucao: 'Ouça e repita: Dó, Mi, Sol, Fá, Mi, Ré, Dó.', notas: [48, 52, 55, 53, 52, 50, 48], toleranciaCents: 50, segundosPorNota: 0.9, referencia: 'frase' },
      { id: 'b', tipo: 'cantar', instrucao: 'Ouça e repita: Sol, Lá, Sol, Mi, Fá, Ré, Mi, Dó.', notas: [55, 57, 55, 52, 53, 50, 52, 48], toleranciaCents: 50, segundosPorNota: 0.9, referencia: 'frase' },
    ],
  },
  {
    id: 'voz-4-4', titulo: 'A terça em outro tom', minutos: 9,
    teoria: [
      'O tom muda de música para música, e a sua terça muda junto. Em Ré maior, a melodia Ré, Mi, Fá# pede Fá#, Sol, Lá.',
      'O caminho é o mesmo da aula anterior de terças: dois degraus acima, pela escala do tom.',
    ],
    dica: 'Antes de começar, cante baixinho a escala do tom. O ouvido se acomoda e a terça aparece.',
    exercicios: [
      { id: 'a', tipo: 'cantar', instrucao: 'A melodia canta Ré, Mi e Fá#. Você canta a terça de cima.', notas: [54, 55, 57], melodia: [50, 52, 54], toleranciaCents: 50, segundosPorNota: 1.8, referencia: 'nenhuma' },
      { id: 'b', tipo: 'cantar', instrucao: 'Agora descendo: a melodia canta Fá#, Mi e Ré.', notas: [57, 55, 54], melodia: [54, 52, 50], toleranciaCents: 50, segundosPorNota: 1.8, referencia: 'nenhuma' },
    ],
  },
  {
    id: 'voz-5-1', titulo: 'Segunda voz na frase inteira', minutos: 9,
    teoria: [
      'Até aqui a segunda voz tinha três notas. No refrão ela acompanha a frase toda, subindo e descendo junto com a melodia.',
      'Continue dois degraus acima. Quando a melodia volta, a sua volta também.',
    ],
    dica: 'Ouça a melodia com um ouvido e você com o outro. Se cantar mais alto que ela, trocaram os papéis.',
    exercicios: [
      { id: 'a', tipo: 'cantar', instrucao: 'A melodia canta Dó, Ré, Mi, Ré, Dó. Você: Mi, Fá, Sol, Fá, Mi.', notas: [52, 53, 55, 53, 52], melodia: [48, 50, 52, 50, 48], toleranciaCents: 50, segundosPorNota: 1.5 },
      { id: 'b', tipo: 'cantar', instrucao: 'Agora sem ouvir a sua nota antes: Mi, Fá, Sol, Lá, Sol.', notas: [52, 53, 55, 57, 55], melodia: [48, 50, 52, 53, 52], toleranciaCents: 50, segundosPorNota: 1.5, referencia: 'nenhuma' },
    ],
  },
  {
    id: 'voz-5-2', titulo: 'A frase com a terça de baixo', minutos: 9,
    teoria: [
      'Quando a melodia é aguda, a segunda voz vai para baixo dela. São os mesmos dois degraus, descendo.',
      'É a voz que quase ninguém percebe e todo mundo sente falta quando some.',
    ],
    dica: 'A melodia vai puxar você para cima. Pense na sua nota antes de abrir a boca.',
    exercicios: [
      { id: 'a', tipo: 'cantar', instrucao: 'A melodia canta Mi, Fá, Sol, Fá, Mi. Você: Dó, Ré, Mi, Ré, Dó.', notas: [48, 50, 52, 50, 48], melodia: [52, 53, 55, 53, 52], toleranciaCents: 50, segundosPorNota: 1.5 },
      { id: 'b', tipo: 'cantar', instrucao: 'Sem ouvir a sua nota antes: Mi, Fá, Mi, Ré, Dó.', notas: [52, 53, 52, 50, 48], melodia: [55, 57, 55, 53, 52], toleranciaCents: 50, segundosPorNota: 1.5, referencia: 'nenhuma' },
    ],
  },
  {
    id: 'voz-5-3', titulo: 'Subir o tom junto com a banda', minutos: 8,
    teoria: [
      'No último refrão a banda pode subir um tom. A frase é a mesma, com todas as notas um tom mais agudas.',
      'Ouça o acorde da passagem antes de cantar. Ele puxa o ouvido para o tom novo.',
    ],
    dica: 'Quem respira antes da subida chega. Quem respira depois já entrou atrasado.',
    exercicios: [
      { id: 'a', tipo: 'cantar', instrucao: 'A frase em Dó: Dó, Ré, Mi, Dó.', notas: [48, 50, 52, 48], toleranciaCents: 45, segundosPorNota: 1 },
      { id: 'b', tipo: 'cantar', instrucao: 'Ouça tudo e repita: Dó, Ré, Mi e, um tom acima, Ré, Mi, Fá#.', notas: [48, 50, 52, 50, 52, 54], toleranciaCents: 50, segundosPorNota: 1, referencia: 'frase' },
    ],
  },
  {
    id: 'voz-5-4', titulo: 'Segurar o fim da frase', minutos: 7,
    teoria: [
      'A última nota é a que mais cai, porque o ar está acabando. Guarde ar para ela.',
      'Solte o ar devagar e mantenha a barriga firme até o som terminar.',
    ],
    dica: 'Termine a nota de propósito. Nota que morre sozinha parece dúvida.',
    exercicios: [
      { id: 'a', tipo: 'cantar', instrucao: 'Um Sol longo, sem deixar cair.', notas: [55], toleranciaCents: 40, segundosPorNota: 4 },
      { id: 'b', tipo: 'cantar', instrucao: 'Mi, Ré e Dó, cada um segurado até o fim.', notas: [52, 50, 48], toleranciaCents: 40, segundosPorNota: 3 },
    ],
  },
  {
    id: 'voz-6-1', titulo: 'Meio tom ou um tom', minutos: 7,
    teoria: [
      'Entre Dó e Ré há um tom. Entre Mi e Fá, só meio tom. É a menor distância que a gente usa, e escapa fácil.',
      'No meio tom, a voz quase não sai do lugar. Quem empurra demais passa da nota.',
    ],
    dica: 'Pense em meio tom como um passo de formiga. O tom é um passo seu.',
    exercicios: [
      { id: 'a', tipo: 'cantar', instrucao: 'Meio tom: Mi, Fá, Mi.', notas: [52, 53, 52], toleranciaCents: 35, segundosPorNota: 1.5 },
      { id: 'b', tipo: 'cantar', instrucao: 'Um tom: Dó, Ré, Dó.', notas: [48, 50, 48], toleranciaCents: 35, segundosPorNota: 1.5 },
      { id: 'c', tipo: 'cantar', instrucao: 'Os dois na mesma frase: Ré, Mi, Fá, Mi, Ré.', notas: [50, 52, 53, 52, 50], toleranciaCents: 40, segundosPorNota: 1.2 },
    ],
  },
  {
    id: 'voz-6-2', titulo: 'A escala menor', minutos: 8,
    teoria: [
      'Várias músicas do culto estão em tom menor. O que muda primeiro é a terceira nota: ela fica meio tom mais baixa que no tom maior.',
      'Em Ré menor, as cinco primeiras são Ré, Mi, Fá, Sol e Lá. O meio tom está entre Mi e Fá.',
    ],
    dica: 'Menor não é cantar triste nem baixo. É só a terceira nota no lugar certo.',
    exercicios: [
      { id: 'a', tipo: 'cantar', instrucao: 'Suba: Ré, Mi, Fá, Sol, Lá.', notas: [50, 52, 53, 55, 57], toleranciaCents: 45, segundosPorNota: 1.2 },
      { id: 'b', tipo: 'cantar', instrucao: 'Desça: Lá, Sol, Fá, Mi, Ré.', notas: [57, 55, 53, 52, 50], toleranciaCents: 45, segundosPorNota: 1.2 },
      { id: 'c', tipo: 'cantar', instrucao: 'Ouça e repita: Ré, Fá, Lá, Sol, Fá, Mi, Ré.', notas: [50, 53, 57, 55, 53, 52, 50], toleranciaCents: 50, segundosPorNota: 1, referencia: 'frase' },
    ],
  },
  {
    id: 'voz-6-3', titulo: 'A segunda voz em tom menor', minutos: 9,
    teoria: [
      'O caminho é o mesmo do tom maior: dois degraus acima da melodia, pela escala do tom.',
      'Em Ré menor, a melodia Ré, Mi, Fá pede Fá, Sol, Lá. Quem canta Fá# no lugar do Fá briga com o acorde da banda.',
    ],
    dica: 'Antes de entrar, cante por dentro Ré, Mi, Fá. O ouvido entende que o tom é menor.',
    exercicios: [
      { id: 'a', tipo: 'cantar', instrucao: 'A melodia canta Ré, Mi, Fá, Mi, Ré. Você: Fá, Sol, Lá, Sol, Fá.', notas: [53, 55, 57, 55, 53], melodia: [50, 52, 53, 52, 50], toleranciaCents: 50, segundosPorNota: 1.5 },
      { id: 'b', tipo: 'cantar', instrucao: 'Terça de baixo, sem ouvir a sua nota antes. A melodia canta Lá, Sol e Fá; você, Fá, Mi e Ré.', notas: [53, 52, 50], melodia: [57, 55, 53], toleranciaCents: 50, segundosPorNota: 1.8, referencia: 'nenhuma' },
    ],
  },
  {
    id: 'voz-6-4', titulo: 'Três vozes: cada um na sua', minutos: 9,
    teoria: [
      'Com três cantores, cada um fica com uma nota do acorde. Nos acordes Dó, Fá e Dó, a melodia pode cantar Sol, Lá, Sol; a segunda voz, Mi, Fá, Mi; e a terceira fica parada no Dó.',
      'A terceira voz costuma se mexer pouco. Parece fácil, mas escorrega fácil para a nota do vizinho.',
    ],
    dica: 'Aqui eu toco só a melodia. Aprenda as duas vozes de baixo e depois cante com mais dois da equipe.',
    exercicios: [
      { id: 'a', tipo: 'cantar', instrucao: 'Segunda voz. A melodia canta Sol, Lá, Sol; você, Mi, Fá, Mi.', notas: [52, 53, 52], melodia: [55, 57, 55], toleranciaCents: 45, segundosPorNota: 1.8 },
      { id: 'b', tipo: 'cantar', instrucao: 'Terceira voz. A melodia é a mesma; você fica no Dó.', notas: [48, 48, 48], melodia: [55, 57, 55], toleranciaCents: 45, segundosPorNota: 1.8 },
      { id: 'c', tipo: 'cantar', instrucao: 'De novo a segunda voz, agora sem ouvir a sua nota antes.', notas: [52, 53, 52], melodia: [55, 57, 55], toleranciaCents: 50, segundosPorNota: 1.8, referencia: 'nenhuma' },
    ],
  },
  {
    id: 'voz-7-1', titulo: 'Achar a primeira nota', minutos: 7,
    teoria: [
      'Nem toda música começa na nota que dá nome ao tom. Muitas começam na terceira ou na quinta nota da escala. Em Dó, são o Mi e o Sol.',
      'Quem conduz precisa dessa nota antes de abrir a boca. Peça o acorde ao teclado ou ao violão, cante o Dó por dentro e suba até ela.',
    ],
    dica: 'Descubra em casa em que nota cada música do domingo começa e anote ao lado do título.',
    exercicios: [
      { id: 'a', tipo: 'cantar', instrucao: 'Do Dó até o Mi, e de volta: Dó, Mi, Dó.', notas: [48, 52, 48], toleranciaCents: 40, segundosPorNota: 1.5 },
      { id: 'b', tipo: 'cantar', instrucao: 'Agora até o Sol: Dó, Sol, Dó.', notas: [48, 55, 48], toleranciaCents: 40, segundosPorNota: 1.5 },
      { id: 'c', tipo: 'cantar', instrucao: 'Uma frase que começa no Sol. Ouça e repita: Sol, Lá, Sol, Mi, Dó.', notas: [55, 57, 55, 52, 48], toleranciaCents: 50, segundosPorNota: 1, referencia: 'frase' },
    ],
  },
  {
    id: 'voz-7-2', titulo: 'Chamar e deixar responder', minutos: 8,
    teoria: [
      'Para ensinar uma música nova, cante uma frase curta e deixe a igreja repetir. Depois junte as frases.',
      'A chamada tem de ser simples: sem enfeite, com o começo e o fim claros. O povo repete exatamente o que ouviu, até o erro.',
    ],
    dica: 'Na hora da resposta, afaste o microfone e ouça. É assim que você descobre se eles aprenderam.',
    exercicios: [
      { id: 'a', tipo: 'cantar', instrucao: 'Uma frase que fica no ar. Ouça e repita: Mi, Fá, Sol, Ré.', notas: [52, 53, 55, 50], toleranciaCents: 45, segundosPorNota: 1, referencia: 'frase' },
      { id: 'b', tipo: 'cantar', instrucao: 'A frase que fecha a anterior. Ouça e repita: Mi, Fá, Ré, Dó.', notas: [52, 53, 50, 48], toleranciaCents: 45, segundosPorNota: 1, referencia: 'frase' },
      { id: 'c', tipo: 'cantar', instrucao: 'As duas juntas, sem parar no meio: Mi, Fá, Sol, Ré, Mi, Fá, Ré, Dó.', notas: [52, 53, 55, 50, 52, 53, 50, 48], toleranciaCents: 50, segundosPorNota: 1, referencia: 'frase' },
    ],
  },
  {
    id: 'voz-7-3', titulo: 'Um tom que a igreja canta', minutos: 8,
    teoria: [
      'O tom bom para a sua voz pode ser alto demais para o povo. Olhe para a nota mais aguda do refrão: é nela que a igreja desiste.',
      'Baixar um ou dois tons costuma bastar. A melodia é a mesma, com todas as notas mais graves.',
    ],
    dica: 'Se no refrão a igreja para de cantar e só assiste, experimente um tom mais baixo no próximo ensaio.',
    exercicios: [
      { id: 'a', tipo: 'cantar', instrucao: 'A frase em Dó: Dó, Mi, Sol, Mi, Dó.', notas: [48, 52, 55, 52, 48], toleranciaCents: 45, segundosPorNota: 1 },
      { id: 'b', tipo: 'cantar', instrucao: 'A mesma frase dois tons acima, em Mi: Mi, Sol#, Si, Sol#, Mi.', notas: [52, 56, 59, 56, 52], toleranciaCents: 45, segundosPorNota: 1 },
    ],
  },
  {
    id: 'voz-7-4', titulo: 'Só vozes, sem a banda', minutos: 8,
    teoria: [
      'Quando a banda para, a voz tende a cair aos poucos, sem ninguém perceber. Quando a banda volta, os dois estão em tons diferentes.',
      'O que mais faz cair é a descida: cada degrau sai um pouco maior do que devia. Desça com passos pequenos e o ar firme.',
    ],
    dica: 'Aqui a frase termina na mesma nota em que começou. Se a última sair mais grave que a primeira, você caiu no caminho.',
    exercicios: [
      { id: 'a', tipo: 'cantar', instrucao: 'Ouça tudo e cante sozinho: Dó, Ré, Mi, Fá, Mi, Ré, Dó.', notas: [48, 50, 52, 53, 52, 50, 48], toleranciaCents: 40, segundosPorNota: 1.2, referencia: 'frase' },
      { id: 'b', tipo: 'cantar', instrucao: 'Começando em cima, que é mais difícil: Sol, Fá, Mi, Ré, Mi, Fá, Sol.', notas: [55, 53, 52, 50, 52, 53, 55], toleranciaCents: 40, segundosPorNota: 1.2, referencia: 'frase' },
    ],
  },
];
