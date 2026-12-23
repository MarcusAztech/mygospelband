import { z } from 'zod';

/** Mensagem da conversa do ministério. Apagada vem sem texto. */
/** As reações que dá para deixar numa mensagem: poucas, para caber na tela e não virar bagunça. */
export const EMOJIS_REACAO = ['🙏', '❤️', '👍', '🔥', '🙌', '😂'] as const;
export const EmojiReacao = z.enum(EMOJIS_REACAO);
export type EmojiReacao = z.infer<typeof EmojiReacao>;

/** Uma reação numa mensagem: quantos deixaram (contando comigo), se eu deixei e o nome dos outros que deixaram. */
export const ReacaoMensagem = z.object({ emoji: EmojiReacao, total: z.number().int(), eu: z.boolean(), nomes: z.array(z.string()) });
export type ReacaoMensagem = z.infer<typeof ReacaoMensagem>;

/** Trecho da mensagem a que esta responde. Texto nulo: a original foi apagada ou o autor dela está silenciado por quem lê. */
export const RespostaA = z.object({ id: z.uuid(), autor: z.string().nullable(), texto: z.string().nullable() });
export type RespostaA = z.infer<typeof RespostaA>;

/** Enquete pedida junto com a mensagem (o texto da mensagem é a pergunta). */
export const EnquetePedida = z.object({
  opcoes: z.array(z.string().trim().min(1).max(80)).min(2).max(6),
  multipla: z.boolean().default(false),
  /** Fecha sozinha depois de tantas horas (até 30 dias). Sem prazo, fica aberta até alguém encerrar. */
  prazoHoras: z.number().int().min(1).max(720).optional(),
});
export type EnquetePedida = z.infer<typeof EnquetePedida>;

/** Enquete com os votos. `nomes`: quem votou na opção, sem você. `votantes`: quantas pessoas votaram.
 * `encerrada`: ninguém mais vota. `podeEncerrar`: você fez a enquete ou está na liderança.
 * `encerraEm`: enquanto aberta, a hora em que fecha sozinha (ou null, sem prazo). */
export const EnqueteDaMensagem = z.object({
  multipla: z.boolean(),
  encerrada: z.boolean(),
  encerraEm: z.string().nullable(),
  podeEncerrar: z.boolean(),
  votantes: z.number().int(),
  opcoes: z.array(z.object({ texto: z.string(), total: z.number().int(), eu: z.boolean(), nomes: z.array(z.string()) })),
});
export type EnqueteDaMensagem = z.infer<typeof EnqueteDaMensagem>;

/** Meu voto: as posições das opções (0 = a primeira). Lista vazia tira o voto. */
export const Votar = z.object({ opcoes: z.array(z.number().int().min(0).max(5)).max(6) });
export type Votar = z.infer<typeof Votar>;

/** Para quem fez a enquete ou a liderança: quem do ministério ainda não votou, e quando foi o último lembrete. */
export const FaltamVotar = z.object({
  faltam: z.array(z.object({ nome: z.string(), avatar: z.string().nullable() })),
  lembradoEm: z.string().nullable(),
});
export type FaltamVotar = z.infer<typeof FaltamVotar>;

/** Encerrar (true) ou reabrir/manter aberta (false). Com `prazoHoras` (só aberta): fecha sozinha daqui a tantas horas; nulo tira o prazo. */
export const EncerrarEnquete = z.object({
  encerrada: z.boolean(),
  prazoHoras: z.number().int().min(1).max(720).nullable().optional(),
}).refine((x) => !(x.encerrada && x.prazoHoras != null), { message: 'Prazo só vale para enquete aberta.', path: ['prazoHoras'] });
export type EncerrarEnquete = z.infer<typeof EncerrarEnquete>;

/** Junta os votos de uma enquete. Quem não aparece em `linhas` (ex.: silenciado por quem lê) não conta. */
export function juntarVotos(opcoes: string[], multipla: boolean, linhas: { opcao: number; usuarioId: string; nome: string }[], euId: string,
  estado: { encerrada: boolean; podeEncerrar: boolean; encerraEm?: string | null } = { encerrada: false, podeEncerrar: false }): EnqueteDaMensagem {
  return {
    multipla,
    encerrada: estado.encerrada, podeEncerrar: estado.podeEncerrar,
    encerraEm: estado.encerrada ? null : estado.encerraEm ?? null,
    votantes: new Set(linhas.map((l) => l.usuarioId)).size,
    opcoes: opcoes.map((texto, i) => {
      const dela = linhas.filter((l) => l.opcao === i);
      return { texto, total: dela.length, eu: dela.some((l) => l.usuarioId === euId), nomes: dela.filter((l) => l.usuarioId !== euId).map((l) => l.nome) };
    }),
  };
}

/** O voto novo ao tocar numa opção: na de uma resposta só, troca (ou tira, se já era a escolhida); na múltipla, liga ou desliga. */
export function votoAoTocar(e: EnqueteDaMensagem, i: number): number[] {
  const meus = e.opcoes.flatMap((o, k) => (o.eu ? [k] : []));
  if (e.multipla) return meus.includes(i) ? meus.filter((k) => k !== i) : [...meus, i].sort();
  return meus.includes(i) ? [] : [i];
}

/** Texto do resultado para mandar na conversa (como resposta à enquete): quem ganhou, ou o empate, e o placar das outras. */
export function resultadoDaEnquete(e: EnqueteDaMensagem): string {
  const votos = (n: number) => `${n} ${n === 1 ? 'voto' : 'votos'}`;
  const maior = Math.max(0, ...e.opcoes.map((o) => o.total));
  if (maior === 0) return '📊 A enquete fechou sem votos.';
  const topo = e.opcoes.filter((o) => o.total === maior);
  const resto = e.opcoes.filter((o) => o.total !== maior).sort((a, b) => b.total - a.total);
  const cabeca = topo.length === 1 ? `📊 Resultado: ${topo[0]!.texto} (${votos(maior)}).`
    : `📊 Resultado: empate entre ${topo.slice(0, -1).map((o) => o.texto).join(', ')} e ${topo.at(-1)!.texto} (${votos(maior)} cada).`;
  return resto.length ? `${cabeca}\n${resto.map((o) => `${o.texto}: ${o.total}`).join(' · ')}` : cabeca;
}

export const MensagemConversa = z.object({
  id: z.uuid(),
  texto: z.string().nullable(),
  apagada: z.boolean(),
  autor: z.object({ id: z.uuid(), nome: z.string(), avatar: z.string().nullable() }).nullable(),
  minha: z.boolean(),
  podeApagar: z.boolean(),
  criadoEm: z.string(),
  /** Reações, na ordem de EMOJIS_REACAO. Mensagem apagada não tem. */
  reacoes: z.array(ReacaoMensagem).optional(),
  /** A mensagem a que esta responde, se for resposta. */
  respostaA: RespostaA.nullable().optional(),
  /** Quem escreveu mudou o texto depois de mandar (o app mostra "editada"). */
  editadaEm: z.string().optional(),
  /** Quem escreveu ainda pode corrigir o texto (até 1 hora depois de mandar). */
  podeEditar: z.boolean().optional(),
  /** Enquete, se a mensagem tiver uma (mensagem apagada não tem). */
  enquete: EnqueteDaMensagem.optional(),
  /** A pessoa guardou esta mensagem para achar depois (só ela vê). */
  salva: z.boolean().optional(),
});
export type MensagemConversa = z.infer<typeof MensagemConversa>;

/** Da mais velha para a mais nova. `antes` é o cursor para buscar as anteriores (nulo = não há mais). */
export const PaginaConversa = z.object({
  itens: z.array(MensagemConversa), antes: z.string().nullable(),
  /** Quem a pessoa silenciou nesta igreja: as mensagens deles não vêm em `itens`. */
  silenciados: z.array(z.object({ id: z.uuid(), nome: z.string() })).default([]),
  /** Se esta conversa avisa no celular de quem lê. Nulo: a pessoa não é do ministério (a liderança lê, mas não recebe aviso). */
  avisoNoCelular: z.boolean().nullable().optional(),
  /** O aviso foi desligado por um tempo e volta sozinho nesta hora. */
  avisoVoltaEm: z.string().nullable().optional(),
  /** Mensagem que a liderança fixou no topo (ensaio, combinados). Nula se não há ou se foi apagada. */
  fixada: MensagemConversa.nullable().optional(),
});
export type PaginaConversa = z.infer<typeof PaginaConversa>;

/** Ligar ou desligar o aviso no celular de uma conversa (as mensagens continuam chegando na conversa). */
export const AvisoDaConversa = z.object({
  ligado: z.boolean(),
  /** Com `ligado: false`, desliga só por estas horas (até 7 dias); sem, fica desligado até a pessoa ligar. */
  horas: z.number().int().min(1).max(168).optional(),
});
export type AvisoDaConversa = z.infer<typeof AvisoDaConversa>;
export const AvisoDaConversaFeito = z.object({ ligado: z.boolean(), voltaEm: z.string().nullable() });
export type AvisoDaConversaFeito = z.infer<typeof AvisoDaConversaFeito>;

export const EnviarMensagem = z.object({ texto: z.string().trim().min(1).max(2000), respostaA: z.uuid().optional(), enquete: EnquetePedida.optional() });
export type EnviarMensagem = z.infer<typeof EnviarMensagem>;

/** Corrigir o texto de uma mensagem minha. */
export const EditarMensagem = z.object({ texto: z.string().trim().min(1).max(2000) });
export type EditarMensagem = z.infer<typeof EditarMensagem>;

/** Conversas que a conta pode abrir, com a última mensagem de cada uma. */
export const ResumoConversa = z.object({
  ministerioId: z.uuid(),
  ministerio: z.string(),
  ultima: z.object({ texto: z.string().nullable(), autor: z.string().nullable(), criadoEm: z.string() }).nullable(),
});
export type ResumoConversa = z.infer<typeof ResumoConversa>;
export const ListaConversas = z.object({ itens: z.array(ResumoConversa) });
export type ListaConversas = z.infer<typeof ListaConversas>;

export const DenunciarMensagem = z.object({ motivo: z.string().trim().max(500).optional() });
export type DenunciarMensagem = z.infer<typeof DenunciarMensagem>;
/** `temQuemVeja`: há alguém da liderança, além de quem escreveu e de quem denunciou, para resolver. */
export const DenunciaFeita = z.object({ temQuemVeja: z.boolean() });

/** Mensagem denunciada, para a liderança resolver. Não diz quem denunciou. */
export const Denuncia = z.object({
  mensagemId: z.uuid(),
  ministerio: z.string(),
  autor: z.string().nullable(),
  /** O texto de quando foi denunciada, mesmo que já tenha sido apagada. */
  texto: z.string(),
  apagada: z.boolean(),
  motivos: z.array(z.string()),
  quantas: z.number().int(),
  criadoEm: z.string(),
});
export type Denuncia = z.infer<typeof Denuncia>;
export const ListaDenuncias = z.object({ itens: z.array(Denuncia) });
export const ResolverDenuncia = z.object({ apagar: z.boolean() });

/** Há mensagem nova desde a última vez que a pessoa abriu? (o app guarda "lida até" no aparelho). */
export function temNovidade(ultima: { criadoEm: string } | null, lidaAte: string | null | undefined): boolean {
  if (!ultima) return false;
  return !lidaAte || new Date(ultima.criadoEm).getTime() > new Date(lidaAte).getTime();
}

/** Junta mensagens novas (do polling) às que já estão na tela, sem repetir e na ordem. */
export function juntarMensagens<T extends { id: string; criadoEm: string }>(atuais: T[], novas: T[]): T[] {
  const porId = new Map(atuais.map((m) => [m.id, m]));
  for (const m of novas) porId.set(m.id, m);
  return [...porId.values()].sort((a, b) => a.criadoEm.localeCompare(b.criadoEm) || a.id.localeCompare(b.id));
}

/** A liderança fixa uma mensagem no topo da conversa (nulo tira). */
export const FixarMensagem = z.object({ mensagemId: z.uuid().nullable() });
export type FixarMensagem = z.infer<typeof FixarMensagem>;
export const MensagemFixada = z.object({ fixada: MensagemConversa.nullable() });
export type MensagemFixada = z.infer<typeof MensagemFixada>;

/** Busca nas mensagens da conversa: as mais novas primeiro, até 30, sem apagadas e sem quem a pessoa silenciou. */
export const BuscaConversa = z.object({ termo: z.string(), itens: z.array(MensagemConversa) });
export type BuscaConversa = z.infer<typeof BuscaConversa>;
/** As enquetes de uma conversa: abertas primeiro, depois as encerradas. */
export const EnquetesDaConversa = z.object({ itens: z.array(MensagemConversa) });
export type EnquetesDaConversa = z.infer<typeof EnquetesDaConversa>;

/** Partes do texto para destacar o termo buscado (sem diferenciar maiúscula nem acento). */
export function partesDaBusca(texto: string, termo: string): { texto: string; achou: boolean }[] {
  const t = semAcento(termo.trim().toLowerCase());
  if (!t) return [{ texto, achou: false }];
  const base = semAcento(texto.toLowerCase());
  const partes: { texto: string; achou: boolean }[] = [];
  let i = 0;
  for (let j = base.indexOf(t); j >= 0; j = base.indexOf(t, i)) {
    if (j > i) partes.push({ texto: texto.slice(i, j), achou: false });
    partes.push({ texto: texto.slice(j, j + t.length), achou: true });
    i = j + t.length;
  }
  if (i < texto.length) partes.push({ texto: texto.slice(i), achou: false });
  return partes;
}
// Tira acento letra por letra, sem mudar o tamanho do texto (os índices batem com o original).
const semAcento = (s: string) => Array.from(s, (c) => { const b = c.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); return b.length === 1 ? b : c; }).join('');

const normal = (s: string) => semAcento(s.toLowerCase());
/** Os "@nome" do texto, já sem o @ (só letras; para no espaço ou na pontuação). */
export function arrobasDoTexto(texto: string): string[] {
  return Array.from(texto.matchAll(/(^|[^\p{L}\p{N}_])@([\p{L}]{2,30})/gu), (m) => normal(m[2]!));
}
/**
 * Quem o texto menciona: "@Ana" chama quem tem o primeiro nome Ana (se houver duas Anas, as duas);
 * "@todos" chama todo mundo da lista (só quando `podeTodos`: a liderança). Sem diferenciar maiúscula nem acento.
 */
export function mencionados<P extends { id: string; nome: string }>(texto: string, pessoas: P[], o: { podeTodos?: boolean } = {}): P[] {
  const arrobas = new Set(arrobasDoTexto(texto));
  if (!arrobas.size) return [];
  if (o.podeTodos && arrobas.has('todos')) return pessoas;
  return pessoas.filter((p) => arrobas.has(normal(p.nome.trim().split(/\s+/)[0] ?? '')));
}
/** "@escala" chama quem está escalado no próximo encontro do ministério (só vale vindo da liderança). */
export function chamaAEscala(texto: string): boolean {
  return arrobasDoTexto(texto).includes('escala');
}
/** O texto em pedaços, marcando os "@nome" para o app destacar. */
export function partesComArroba(texto: string): { texto: string; arroba: boolean }[] {
  const partes: { texto: string; arroba: boolean }[] = [];
  let i = 0;
  for (const m of texto.matchAll(/(^|[^\p{L}\p{N}_])(@[\p{L}]{2,30})/gu)) {
    const ini = m.index! + m[1]!.length;
    if (ini > i) partes.push({ texto: texto.slice(i, ini), arroba: false });
    partes.push({ texto: m[2]!, arroba: true });
    i = ini + m[2]!.length;
  }
  if (i < texto.length) partes.push({ texto: texto.slice(i), arroba: false });
  return partes;
}

/** Mensagens recentes (30 dias) que mencionam a pessoa, nas conversas que ela pode abrir. */
export const MencaoConversa = z.object({
  ministerioId: z.uuid(), ministerio: z.string(), mensagem: MensagemConversa,
  /** 'mencao': chamou por @nome; 'resposta': respondeu a uma mensagem sua. */
  tipo: z.enum(['mencao', 'resposta']).default('mencao'),
});
export type MencaoConversa = z.infer<typeof MencaoConversa>;
export const ListaMencoes = z.object({ itens: z.array(MencaoConversa) });
export type ListaMencoes = z.infer<typeof ListaMencoes>;

/** Guardar (true) ou tirar dos guardados (false) uma mensagem da conversa. */
export const SalvarMensagem = z.object({ salva: z.boolean() });
export type SalvarMensagem = z.infer<typeof SalvarMensagem>;

/** Mensagem que a pessoa guardou, com o ministério, da guardada mais nova para a mais velha. */
export const MensagemSalva = z.object({ ministerioId: z.uuid(), ministerio: z.string(), salvaEm: z.string(), mensagem: MensagemConversa });
export type MensagemSalva = z.infer<typeof MensagemSalva>;
export const ListaMensagensSalvas = z.object({ itens: z.array(MensagemSalva) });
export type ListaMensagensSalvas = z.infer<typeof ListaMensagensSalvas>;

/** Enquete aberta (dos últimos 14 dias) em que a pessoa ainda não votou. */
export const EnqueteSemMeuVoto = z.object({
  mensagemId: z.uuid(), ministerioId: z.uuid(), ministerio: z.string(),
  pergunta: z.string(), autor: z.string().nullable(), criadoEm: z.string(), votantes: z.number().int(),
  /** Quando fecha sozinha (nulo = sem prazo). As que fecham antes vêm primeiro. */
  encerraEm: z.string().nullable().default(null),
});
export type EnqueteSemMeuVoto = z.infer<typeof EnqueteSemMeuVoto>;
export const ListaEnquetesSemMeuVoto = z.object({ itens: z.array(EnqueteSemMeuVoto) });
export type ListaEnquetesSemMeuVoto = z.infer<typeof ListaEnquetesSemMeuVoto>;

/** Enquete minha que fechou nos últimos 3 dias (encerrada à mão ou pelo prazo), com o resultado pronto para contar. */
export const MinhaEnqueteFechada = z.object({
  mensagemId: z.uuid(), ministerioId: z.uuid(), ministerio: z.string(),
  pergunta: z.string(), fechouEm: z.string(), votantes: z.number().int(), resultado: z.string(),
});
export type MinhaEnqueteFechada = z.infer<typeof MinhaEnqueteFechada>;
export const ListaMinhasEnquetesFechadas = z.object({ itens: z.array(MinhaEnqueteFechada) });
export type ListaMinhasEnquetesFechadas = z.infer<typeof ListaMinhasEnquetesFechadas>;

/** Deixar ou tirar uma reação (tocar de novo tira). */
export const Reagir = z.object({ emoji: EmojiReacao });
export type Reagir = z.infer<typeof Reagir>;
export const ReacoesDaMensagem = z.object({ mensagemId: z.uuid(), reacoes: z.array(ReacaoMensagem) });
export type ReacoesDaMensagem = z.infer<typeof ReacoesDaMensagem>;

/** Junta as linhas (uma por pessoa e emoji) em reações, na ordem fixa dos emojis. */
export function juntarReacoes(linhas: { emoji: string; usuarioId: string; nome: string }[], euId: string): ReacaoMensagem[] {
  return EMOJIS_REACAO.flatMap((emoji) => {
    const dele = linhas.filter((l) => l.emoji === emoji);
    if (dele.length === 0) return [];
    return [{ emoji, total: dele.length, eu: dele.some((l) => l.usuarioId === euId), nomes: dele.filter((l) => l.usuarioId !== euId).map((l) => l.nome) }];
  });
}

/** "Ana e Bia" / "Você, Ana e mais 2": quem deixou a reação, para o leitor de tela e a dica. */
export function quemReagiu(r: ReacaoMensagem): string {
  const nomes = [...(r.eu ? ['Você'] : []), ...r.nomes];
  if (nomes.length <= 3) return nomes.length <= 1 ? nomes.join('') : `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}`;
  return `${nomes.slice(0, 2).join(', ')} e mais ${nomes.length - 2}`;
}

/** Menções e respostas ainda não vistas: mais novas que o "lida até" da conversa e dos últimos `dias` dias. */
export function mencoesNaoLidas<T extends { ministerioId: string; mensagem: { criadoEm: string } }>(itens: T[], lidas: Record<string, string | null | undefined>, agora: Date, dias = 7): T[] {
  const limite = agora.getTime() - dias * 86_400_000;
  return itens.filter((x) => {
    const t = new Date(x.mensagem.criadoEm).getTime();
    const lida = lidas[x.ministerioId];
    return t >= limite && (!lida || t > new Date(lida).getTime());
  });
}
