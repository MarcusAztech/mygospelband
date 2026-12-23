import type { InstrumentoEnsino } from '@mgb/contratos';
import type { Href } from 'expo-router';

/** O que dá para abrir a qualquer hora, sem aula. A explicação também é procurada na busca da Escola. */
export const FERRAMENTAS_DA_ESCOLA: {
  id: string; nome: string; explica: string; rota: Href; pedeLogin: boolean;
  /** O botão no cartão Ferramentas. Sem ele, só a busca acha: outra já abre a mesma tela ou ela tem cartão próprio. */
  cartao?: string;
  /** Para quem serve. Sem isto, para todos. */
  so?: InstrumentoEnsino[];
}[] = [
  { id: 'afinador', nome: 'Afinador', explica: 'Afinar violão, guitarra e baixo pelo microfone.', rota: '/ferramentas', pedeLogin: false, cartao: 'Afinador, metrônomo e fundo' },
  { id: 'metronomo', nome: 'Metrônomo', explica: 'Marcar o andamento, em BPM, e subir a velocidade aos poucos.', rota: '/ferramentas', pedeLogin: false },
  { id: 'fundo', nome: 'Fundo contínuo', explica: 'Um som parado no tom, para orar ou passar de uma música para outra. Pad.', rota: '/ferramentas', pedeLogin: false },
  { id: 'acordes', nome: 'Acordes', explica: 'Ver como se faz uma cifra no violão, no teclado e no baixo.', rota: '/acordes', pedeLogin: false, cartao: 'Acordes', so: ['teclado', 'violao', 'guitarra', 'baixo'] },
  { id: 'nome-do-acorde', nome: 'Descobrir o nome do acorde', explica: 'Marcar as notas que está tocando e ver a cifra.', rota: '/acordes?modo=descobrir', pedeLogin: false },
  { id: 'ouvir-musica', nome: 'Tirar a música de uma gravação', explica: 'O app ouve o áudio e mostra o tom, os acordes, as partes e o solo, para tocar no seu instrumento. Cifra, tirar de ouvido, separar os instrumentos.', rota: '/ouvir-musica?de=escola', pedeLogin: false, cartao: 'Tirar a música de uma gravação' },
  { id: 'banda', nome: 'Tocar os seus acordes com a banda', explica: 'Escrever uma sequência e tocar com bateria e baixo. Acompanhamento.', rota: '/acordes?modo=tocar', pedeLogin: false, cartao: 'Tocar os seus acordes com a banda' },
  { id: 'dedos', nome: 'Exercícios de dedo', explica: 'Soltar os dedos no violão, na guitarra, no baixo e no teclado. Agilidade, aranha, digitação, aquecimento.', rota: '/dedos', pedeLogin: false, cartao: 'Exercícios de dedo', so: ['teclado', 'violao', 'guitarra', 'baixo'] },
  { id: 'maos', nome: 'Exercícios de mão, na bateria', explica: 'Toque simples, duplo, paradiddle e acentos. Baqueta, rudimentos.', rota: '/maos', pedeLogin: false, cartao: 'Exercícios de mão', so: ['bateria'] },
  { id: 'linha-de-baixo', nome: 'Linha de baixo', explica: 'O que o baixo pode tocar nos acordes da música, em tablatura: fundamental, quinta, oitava e nota de passagem. Contrabaixo.', rota: '/linha-de-baixo', pedeLogin: false, cartao: 'Linha de baixo para os seus acordes', so: ['baixo'] },
  { id: 'maos-no-teclado', nome: 'Acompanhar no teclado', explica: 'O que cada mão faz nos acordes da música: acorde segurado, um por tempo ou uma nota por vez. Arpejo, inversões, piano.', rota: '/acompanhar-no-teclado', pedeLogin: false, cartao: 'As duas mãos nos seus acordes', so: ['teclado'] },
  { id: 'violao-nos-acordes', nome: 'Violão nos seus acordes', explica: 'Batida e dedilhado nos acordes da música, com a forma de cada um e o capotraste que poupa pestana.', rota: '/violao-nos-acordes', pedeLogin: false, cartao: 'O violão nos seus acordes', so: ['violao'] },
  { id: 'dedilhado', nome: 'Dedilhar os seus acordes', explica: 'Que dedo toca cada corda do violão nos acordes da música.', rota: '/violao-nos-acordes?jeito=dedilhado', pedeLogin: false },
  { id: 'guitarra-nos-acordes', nome: 'Guitarra nos seus acordes', explica: 'Acordes pequenos nas três cordas finas para os acordes da música, sem embolar com o violão e o teclado. Tríade, base.', rota: '/guitarra-nos-acordes', pedeLogin: false, cartao: 'A guitarra nos seus acordes', so: ['guitarra'] },
  { id: 'power-chords', nome: 'Power chords', explica: 'Onde fica cada power chord da música, na 6ª ou na 5ª corda. Peso, distorção, rock.', rota: '/guitarra-nos-acordes?forma=power', pedeLogin: false },
  { id: 'viradas', nome: 'Viradas da bateria', explica: 'Escolher uma virada pelo tamanho, ouvir e tocar junto. Passagem, repique.', rota: '/viradas', pedeLogin: false, cartao: 'Viradas da bateria', so: ['bateria'] },
  { id: 'bateria-na-musica', nome: 'A bateria da música inteira', explica: 'A levada de cada parte, da introdução ao final, e o que tocar na mudança de uma para a outra. Estrutura, dinâmica.', rota: '/bateria-na-musica', pedeLogin: false, cartao: 'A bateria da música inteira', so: ['bateria'] },
  { id: 'musica-em-partes', nome: 'A música inteira com a banda', explica: 'Escrever os acordes de cada parte, da introdução ao final, e tocar tudo com bateria e baixo. Verso, refrão, ponte.', rota: '/musica-em-partes', pedeLogin: false, cartao: 'A música inteira com a banda', so: ['teclado', 'violao', 'guitarra', 'baixo', 'voz'] },
  { id: 'respirar', nome: 'Respirar para cantar', explica: 'Fôlego e respiração para frases longas.', rota: '/respirar', pedeLogin: false, cartao: 'Respirar para cantar', so: ['voz'] },
  { id: 'ver-voz', nome: 'Ver a minha voz', explica: 'A afinação de quem canta desenhada na hora, e a melodia que você canta mostrada no instrumento e na pauta: segurar a nota, desafinar, vibrato, tirar uma melodia, achar o tom dela.', rota: '/ver-voz', pedeLogin: false, cartao: 'Ver a minha voz', so: ['voz'] },
  { id: 'vozes-de-apoio', nome: 'Vozes de apoio', explica: 'Três vozes para os acordes da música: a nota de cada uma e para onde ela anda. Segunda voz, harmonia, backing vocal, coro.', rota: '/vozes-de-apoio', pedeLogin: false, cartao: 'Vozes de apoio para os seus acordes', so: ['voz'] },
  { id: 'dicionario', nome: 'Dicionário do músico', explica: 'O que cada palavra quer dizer.', rota: '/dicionario', pedeLogin: false },
  { id: 'caderno', nome: 'Meu caderno', explica: 'As suas anotações das aulas.', rota: '/caderno', pedeLogin: true },
  { id: 'pratica', nome: 'Minha prática', explica: 'Dias, meta, conquistas e o que mais escapa.', rota: '/minha-pratica', pedeLogin: true },
];

type NoCartao = (typeof FERRAMENTAS_DA_ESCOLA)[number] & { cartao: string };

/** As gerais e as dos instrumentos da pessoa, separadas das outras. Quem ainda não escolheu instrumento vê primeiro só as gerais. */
export function ferramentasDoCartao(meus: InstrumentoEnsino[]): { minhas: NoCartao[]; outras: NoCartao[] } {
  const todas = FERRAMENTAS_DA_ESCOLA.filter((f): f is NoCartao => !!f.cartao);
  const serve = ({ so }: NoCartao) => !so || so.some((i) => meus.includes(i));
  return { minhas: todas.filter(serve), outras: todas.filter((f) => !serve(f)) };
}
