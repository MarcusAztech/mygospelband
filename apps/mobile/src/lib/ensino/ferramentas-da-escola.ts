import type { Href } from 'expo-router';

/** O que dá para abrir a qualquer hora, sem aula. A explicação também é procurada na busca da Escola. */
export const FERRAMENTAS_DA_ESCOLA: { id: string; nome: string; explica: string; rota: Href; pedeLogin: boolean }[] = [
  { id: 'afinador', nome: 'Afinador', explica: 'Afinar violão, guitarra e baixo pelo microfone.', rota: '/ferramentas', pedeLogin: false },
  { id: 'metronomo', nome: 'Metrônomo', explica: 'Marcar o andamento, em BPM, e subir a velocidade aos poucos.', rota: '/ferramentas', pedeLogin: false },
  { id: 'fundo', nome: 'Fundo contínuo', explica: 'Um som parado no tom, para orar ou passar de uma música para outra. Pad.', rota: '/ferramentas', pedeLogin: false },
  { id: 'acordes', nome: 'Acordes', explica: 'Ver como se faz uma cifra no violão, no teclado e no baixo.', rota: '/acordes', pedeLogin: false },
  { id: 'nome-do-acorde', nome: 'Descobrir o nome do acorde', explica: 'Marcar as notas que está tocando e ver a cifra.', rota: '/acordes?modo=descobrir', pedeLogin: false },
  { id: 'banda', nome: 'Tocar os seus acordes com a banda', explica: 'Escrever uma sequência e tocar com bateria e baixo. Acompanhamento.', rota: '/acordes?modo=tocar', pedeLogin: false },
  { id: 'dedos', nome: 'Exercícios de dedo', explica: 'Soltar os dedos no violão, na guitarra, no baixo e no teclado. Agilidade, aranha, digitação, aquecimento.', rota: '/dedos', pedeLogin: false },
  { id: 'maos', nome: 'Exercícios de mão, na bateria', explica: 'Toque simples, duplo, paradiddle e acentos. Baqueta, rudimentos.', rota: '/maos', pedeLogin: false },
  { id: 'linha-de-baixo', nome: 'Linha de baixo', explica: 'O que o baixo pode tocar nos acordes da música, em tablatura: fundamental, quinta, oitava e nota de passagem. Contrabaixo.', rota: '/linha-de-baixo', pedeLogin: false },
  { id: 'viradas', nome: 'Viradas da bateria', explica: 'Escolher uma virada pelo tamanho, ouvir e tocar junto. Passagem, repique.', rota: '/viradas', pedeLogin: false },
  { id: 'respirar', nome: 'Respirar para cantar', explica: 'Fôlego e respiração para frases longas.', rota: '/respirar', pedeLogin: false },
  { id: 'ver-voz', nome: 'Ver a minha voz', explica: 'A afinação de quem canta desenhada na hora: segurar a nota, desafinar, vibrato.', rota: '/ver-voz', pedeLogin: false },
  { id: 'dicionario', nome: 'Dicionário do músico', explica: 'O que cada palavra quer dizer.', rota: '/dicionario', pedeLogin: false },
  { id: 'caderno', nome: 'Meu caderno', explica: 'As suas anotações das aulas.', rota: '/caderno', pedeLogin: true },
  { id: 'pratica', nome: 'Minha prática', explica: 'Dias, meta, conquistas e o que mais escapa.', rota: '/minha-pratica', pedeLogin: true },
];
