import { tr } from '@/lib/idioma';
import { mapaEscrito, type ItemRepertorio } from '@mgb/contratos';

/* O que mudou no repertório desde que o músico viu pela última vez, sem React Native, para testar. */

/** Retrato curto de uma música: id, título, tom, versão, quem canta, recado e, se houver, o arranjo. Cabe pouco no cofre do celular. */
export type Retrato = [id: string, titulo: string, tom: string, versao: string, canta: string, recado: string, arranjo?: string];
/** Cultos vistos, do mais novo para o mais antigo. */
export type Vistos = [cultoId: string, musicas: Retrato[]][];

/** O cofre do celular só garante valores de até 2048 bytes. */
const LIMITE = 2000;
/** O começo do UUIDv7 é a hora; o fim é o que distingue. */
const curto = (id: string | undefined) => id?.slice(-12) ?? '';

/** Marca curta do recado, só para saber se mudou. */
function marca(texto: string): string {
  let n = 5381;
  for (let i = 0; i < texto.length; i++) n = ((n * 33) ^ texto.charCodeAt(i)) >>> 0;
  return texto ? n.toString(36) : '';
}

export function retratar(itens: ItemRepertorio[]): Retrato[] {
  return [...itens].sort((a, b) => a.ordem - b.ordem).map((i) => [
    curto(i.musicaId), Array.from(i.titulo).slice(0, 40).join(''), i.tom ?? i.versao?.tom ?? '', curto(i.versao?.id), curto(i.canta?.id), marca(i.recado ?? ''),
    // Só ocupa lugar quando existe: quem já tinha visto o culto não vê aviso à toa.
    ...(i.arranjo ? [marca(mapaEscrito(i.arranjo))] as [string] : [] as []),
  ]);
}

const ehRetrato = (r: unknown): r is Retrato => Array.isArray(r) && (r.length === 6 || r.length === 7) && r.every((c) => typeof c === 'string');

export function lerVistos(texto: string | null): Vistos {
  try {
    const v: unknown = JSON.parse(texto ?? '[]');
    if (!Array.isArray(v)) return [];
    return v.filter((c): c is Vistos[number] => Array.isArray(c) && typeof c[0] === 'string' && Array.isArray(c[1]) && c[1].every(ehRetrato));
  } catch { return []; }
}

export const vistoDoCulto = (vistos: Vistos, cultoId: string): Retrato[] | null => vistos.find(([id]) => id === curto(cultoId))?.[1] ?? null;

/** Guarda o culto na frente e solta os mais antigos quando não cabe. O que acabou de ser visto sempre fica. */
export function lembrarVisto(vistos: Vistos, cultoId: string, musicas: Retrato[]): Vistos {
  const novos: Vistos = [[curto(cultoId), musicas], ...vistos.filter(([id]) => id !== curto(cultoId))];
  // Em bytes: título com acento ocupa mais que uma posição.
  while (novos.length > 1 && encodeURIComponent(JSON.stringify(novos)).replace(/%../g, 'x').length > LIMITE) novos.pop();
  return novos;
}

/** A mesma música pode aparecer duas vezes: a chave leva em conta qual das vezes é. */
function chaves(ids: string[]): string[] {
  const vezes = new Map<string, number>();
  return ids.map((id) => {
    const n = vezes.get(id) ?? 0;
    vezes.set(id, n + 1);
    return `${id}#${n}`;
  });
}

/** Frases do que mudou, na ordem do repertório de agora. Vazio = nada mudou. */
export function oQueMudou(antes: Retrato[], itens: ItemRepertorio[]): string[] {
  const agora = [...itens].sort((a, b) => a.ordem - b.ordem);
  const retratos = retratar(agora);
  const chavesAntes = chaves(antes.map((r) => r[0]));
  const chavesAgora = chaves(retratos.map((r) => r[0]));
  const frases: string[] = [];
  agora.forEach((item, i) => {
    const [, , tom, versao, canta, recado, arranjo = ''] = retratos[i]!;
    const a = antes[chavesAntes.indexOf(chavesAgora[i]!)];
    if (!a) return void frases.push(`${tr('Entrou: {0}', item.titulo)}${tom ? tr(', em {0}', tom) : ''}`);
    if (a[2] !== tom) frases.push(`${item.titulo}: ${!tom ? tr('ficou sem tom') : a[2] ? tr('o tom era {0} e agora é {1}', a[2], tom) : tr('o tom agora é {0}', tom)}`);
    if (a[3] !== versao) frases.push(`${item.titulo}: ${item.versao ? tr('a versão agora é {0}', item.versao.nome) : tr('ficou sem versão indicada')}`);
    if (a[4] !== canta) frases.push(`${item.titulo}: ${item.canta ? tr('agora quem canta é {0}', item.canta.nome) : tr('ficou sem ninguém para cantar')}`);
    if (a[5] !== recado) frases.push(`${item.titulo}: ${item.recado ? tr('recado novo, "{0}"', item.recado) : tr('o recado saiu')}`);
    if ((a[6] ?? '') !== arranjo) frases.push(`${item.titulo}: ${item.arranjo ? tr('o arranjo agora é {0}', mapaEscrito(item.arranjo)) : tr('voltou o arranjo de sempre')}`);
  });
  antes.forEach((r, i) => { if (!chavesAgora.includes(chavesAntes[i]!)) frases.push(tr('Saiu: {0}', r[1]!)); });
  // Entrar ou sair desloca as outras sem mudar a ordem entre elas.
  const ficaramAntes = chavesAntes.filter((c) => chavesAgora.includes(c));
  const ficaramAgora = chavesAgora.filter((c) => chavesAntes.includes(c));
  if (ficaramAntes.join() !== ficaramAgora.join()) frases.push(tr('A ordem das músicas mudou'));
  return frases;
}
