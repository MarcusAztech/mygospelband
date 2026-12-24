import { tr } from '@/lib/idioma';
import type { AulaAberta, EvolucaoDosTreinos, NivelOuvido, PraticaLivre, TreinoDoDia, TreinosRapidos } from '@mgb/contratos';
import { resumoDoDia } from './dia';

/** Nome, texto e tela de cada treino fora das aulas. */
export const RAPIDOS = {
  ouvido: { icone: '👂', nome: tr('Treino de ouvido'), explica: tr('Diga que acorde tocou.'), rota: '/ouvido' },
  intervalos: { icone: '📏', nome: tr('Distância entre notas'), explica: tr('Ouça duas notas e diga quanto uma está longe da outra.'), rota: '/intervalos' },
  tonica: { icone: '🏠', nome: tr('Achar o tom'), explica: tr('Alguém começa a cantar e você descobre em que tom está.'), rota: '/achar-tom' },
  cifra: { icone: '📝', nome: tr('Tirar a cifra'), explica: tr('Ouça os acordes seguidos e escreva um por um.'), rota: '/tirar-cifra' },
  frases: { icone: '🦜', nome: tr('Repetir de ouvido'), explica: tr('O app toca uma frase curta e você toca de volta no seu instrumento.'), rota: '/frases' },
  ritmo: { icone: '🥁', nome: tr('Ler ritmo'), explica: tr('Leia as figuras e toque no tempo.'), rota: '/ritmo' },
  eco: { icone: '👏', nome: tr('Repetir o ritmo'), explica: tr('O app bate um ritmo e você responde no compasso seguinte.'), rota: '/eco' },
  pulso: { icone: '🧭', nome: tr('Segurar o tempo'), explica: tr('O metrônomo some e você continua.'), rota: '/pulso' },
  puxar: { icone: '🚦', nome: tr('Puxar a música'), explica: tr('Comece no andamento certo, de memória.'), rota: '/puxar' },
  compasso: { icone: '🔎', nome: tr('Dizer o compasso'), explica: tr('Ouça um trecho e diga se é 3/4, 4/4 ou 6/8.'), rota: '/qual-compasso' },
  leitura: { icone: '🎼', nome: tr('Ler notas'), explica: tr('Leia a pauta e toque no tecladinho.'), rota: '/notas' },
  tom: { icone: '🔀', nome: tr('Mudar de tom'), explica: tr('Troque os acordes de cabeça.'), rota: '/mudar-tom' },
  escalas: { icone: '🎶', nome: tr('Escalas'), explica: tr('Ache as notas do tom no instrumento.'), rota: '/escalas' },
  batidas: { icone: '🤚', nome: tr('Batidas e levadas'), explica: tr('Ache a batida que combina com a música e treine no andamento dela.'), rota: '/batidas' },
  trocas: { icone: '⏱️', nome: tr('Troca de acordes'), explica: tr('Um minuto entre dois acordes no violão.'), rota: '/trocas-acordes' },
  dedilhado: { icone: '🪕', nome: tr('Dedilhado'), explica: tr('Um dedo por vez, com os acordes das músicas do culto.'), rota: '/dedilhado' },
  inversoes: { icone: '🎹', nome: tr('Acordes perto da mão'), explica: tr('Troque de acorde no teclado sem pular.'), rota: '/inversoes' },
  ligar: { icone: '🔗', nome: tr('Ligar os acordes'), explica: tr('Ache a nota que leva o baixo de um acorde ao outro.'), rota: '/ligar-acordes' },
  decorar: { icone: '🧠', nome: tr('Decorar a música'), explica: tr('Olhe os acordes de cada parte, esconda e escreva de memória.'), rota: '/decorar' },
  graus: { icone: '🔢', nome: tr('Acordes em graus'), explica: tr('Entenda por que a música soa assim.'), rota: '/graus' },
  vozes: { icone: '🎤', nome: tr('Cantar em vozes'), explica: tr('Aprenda a linha da sua voz.'), rota: '/vozes' },
  numeros: { icone: '🎯', nome: tr('Cantar pelo número'), explica: tr('Leia 1, 3, 5 e ache cada nota sem ouvir antes.'), rota: '/cantar-numeros' },
  aquecer: { icone: '🔥', nome: tr('Aquecer a voz'), explica: tr('Dois minutos antes de cantar, na sua extensão.'), rota: '/aquecer' },
  palavras: { icone: '💬', nome: tr('Palavras de músico'), explica: tr('Leia o que quer dizer e ache a palavra.'), rota: '/palavras' },
} as const satisfies Record<PraticaLivre, { icone: string; nome: string; explica: string; rota: string }>;

export const NIVEL: Record<NivelOuvido, string> = { 1: tr('fácil'), 2: 'normal', 3: tr('difícil') };

function quando(dia: string, hoje: string): string {
  const dias = Math.round((Date.parse(hoje) - Date.parse(dia)) / 86_400_000);
  return dias <= 0 ? tr('hoje') : dias === 1 ? tr('ontem') : tr('há {0} dias', dias);
}

export function situacaoDoTreino({ minutos, nivel, ultima }: TreinosRapidos['itens'][number], hoje: string): string {
  if (!ultima) return tr('{0} min · ainda não fez', minutos);
  return [`${minutos} min`, ...(nivel ? [tr('nível {0}', NIVEL[nivel])] : []), tr('nota {0} {1}', ultima.nota, quando(ultima.dia, hoje))].join(' · ');
}

/** Com menos do que isto, uma nota boa ou ruim decide tudo. */
const VEZES_PARA_COMPARAR = 3;
/** Diferença menor do que esta é o balanço normal de um dia para o outro. */
const DIFERENCA = 5;

const media = (notas: number[]) => Math.round(notas.reduce((s, n) => s + n, 0) / notas.length);

/** Uma frase sobre as últimas vezes, da mais antiga para a mais nova. Só compara notas do mesmo nível. */
export function fraseDaEvolucao(feitas: EvolucaoDosTreinos['itens'][number]['feitas']): string {
  const faltam = VEZES_PARA_COMPARAR - feitas.length;
  if (faltam > 0) return tr('Faça mais {0} {1} para eu comparar.', faltam, faltam === 1 ? tr('vez') : tr('vezes'));
  const [antes, agora] = [feitas[0]!.nivel, feitas.at(-1)!.nivel];
  if (antes && agora && antes < agora) return tr('Passou do nível {0} para o {1}.', NIVEL[antes], NIVEL[agora]);
  if (antes && agora && antes > agora) return tr('Voltou do nível {0} para o {1}, para firmar.', NIVEL[antes], NIVEL[agora]);
  const notas = feitas.filter((f) => f.nivel === agora).map((f) => f.nota);
  const metade = Math.floor(notas.length / 2);
  const [comeco, fim] = [media(notas.slice(0, metade)), media(notas.slice(-metade))];
  if (fim - comeco > DIFERENCA) return tr('Subiu de {0} para {1}, em média.', comeco, fim);
  if (comeco - fim > DIFERENCA) return tr('Caiu de {0} para {1}, em média. Volte com calma.', comeco, fim);
  return tr('Firme perto de {0}.', media(notas));
}

type Item = TreinosRapidos['itens'][number];

/** Os que servem para o instrumento da pessoa vêm na frente; os outros continuam à mão. */
export const separarTreinos = (itens: Item[]) => ({ meus: itens.filter((i) => i.paraMim), outros: itens.filter((i) => !i.paraMim) });

/** Na ordem da Escola: do que todos treinam ao que é de um instrumento só. */
const ASSUNTOS: { nome: string; icone: string; tipos: PraticaLivre[] }[] = [
  { nome: tr('Ouvido'), icone: '🎧', tipos: ['ouvido', 'intervalos', 'tonica', 'cifra', 'frases'] },
  { nome: tr('Ritmo'), icone: '🥁', tipos: ['ritmo', 'eco', 'pulso', 'puxar', 'compasso'] },
  { nome: tr('Leitura e teoria'), icone: '🎼', tipos: ['leitura', 'tom', 'graus', 'palavras'] },
  { nome: tr('No instrumento'), icone: '🎸', tipos: ['batidas', 'escalas', 'trocas', 'dedilhado', 'inversoes', 'ligar', 'decorar'] },
  { nome: 'Voz', icone: '🎤', tipos: ['vozes', 'numeros', 'aquecer'] },
];

/** Todos seguidos viravam uma lista comprida demais no celular. `resumo` diz o que há dentro sem abrir. */
export const porAssunto = (itens: Item[]) => ASSUNTOS
  .map(({ nome, icone, tipos }) => ({ nome, icone, itens: tipos.flatMap((t) => itens.filter((i) => i.tipo === t)) }))
  .filter((a) => a.itens.length > 0)
  .map((a) => ({ ...a, resumo: a.itens.map((i) => RAPIDOS[i.tipo].nome).join(', ') }));

/** O plano de hoje acabou e a meta ainda não: um treino rápido completa o dia. */
export function rapidoParaSeguir(t: Pick<TreinoDoDia, 'metaMinutos' | 'minutosFeitos' | 'itens' | 'precisaNivelar'> | undefined, rapidos: TreinosRapidos | undefined) {
  if (!t || t.precisaNivelar) return null;
  const { bateuMeta, proximo } = resumoDoDia(t);
  const item = rapidos?.itens.find((i) => i.tipo === rapidos.sugestao);
  return bateuMeta || proximo || !item ? null : { ...item, ...RAPIDOS[item.tipo] };
}

/** O treino que firma a aula recém-feita. Some se já foi feito hoje ou se o plano do dia já mostra o mesmo (`jaNaTela`). */
export function rapidoParaFirmar(treino: AulaAberta['treino'] | undefined, rapidos: TreinosRapidos | undefined, jaNaTela?: PraticaLivre) {
  const item = treino && rapidos?.itens.find((i) => i.tipo === treino.tipo);
  if (!item || item.tipo === jaNaTela || item.ultima?.dia === rapidos!.hoje) return null;
  return { ...item, ...RAPIDOS[item.tipo], motivo: treino.motivo };
}
