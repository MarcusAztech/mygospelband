import type { ItemHistorico, ListaHistorico } from '@mgb/contratos';
import { desc, eq, inArray, sql } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { auditoria, membros, usuarios } from '../db/esquema/index.js';
import { buscarPlano, descreverRegraFixa, lerRegraFixa, nomeDoMes } from '@mgb/contratos';

const INSTRUMENTO: Record<string, string> = { voz: 'voz', teclado: 'teclado', violao: 'violão', guitarra: 'guitarra', baixo: 'baixo', bateria: 'bateria', outro: 'outro instrumento' };

type Dados = Record<string, unknown> | null;

const texto = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
const aspas = (v: unknown) => (texto(v) ? ` “${texto(v)}”` : '');

function dataCurta(v: unknown): string {
  if (typeof v !== 'string') return '';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return '';
  return ` para ${d.toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo', weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
  })}`;
}

const SUJEITO: Record<string, string> = {
  musicas: 'a música', musica_versoes: 'uma versão de música', repertorios: 'o repertório', ministerios: 'o ministério',
  cultos: 'um culto', igrejas: 'a igreja', convites: 'um convite', publicacoes: 'uma música na comunidade', versao_letras: 'a letra de uma música', versao_partituras: 'a partitura', telao_imagens: 'a imagem do telão',
};

/**
 * Frase do histórico a partir da linha de auditoria. Usa só campos conhecidos de `depois`:
 * nunca devolve o JSON cru (o contato de convidado, por exemplo, não sai daqui).
 */
export function fraseDoHistorico(acao: string, entidade: string, depois: Dados, nomes: Map<string, string>): string {
  const d = depois ?? {};
  const nomeMembro = typeof d.membroId === 'string' ? nomes.get(d.membroId) : undefined;
  const convidado = d.convidado && typeof d.convidado === 'object' ? texto((d.convidado as Dados)?.nome) : null;
  const porEmail = d.por === 'e-mail' ? ' pelo e-mail' : '';
  switch (`${acao}:${entidade}`) {
    case 'escalar:escalas':
      return `escalou ${nomeMembro ?? (convidado ? `${convidado} (de fora)` : 'alguém')}${texto(d.funcao) ? ` em ${texto(d.funcao)}` : ''}${d.aprendiz === true ? ' como aprendiz' : ''}${d.rascunho === true ? ' (rascunho)' : ''}`;
    case 'desescalar:escalas': return 'tirou alguém da escala';
    case 'confirmado:escalas': return `confirmou a escala${porEmail}`;
    case 'recusado:escalas': return `recusou a escala${porEmail}`;
    case 'pedir_troca:escalas': return `pediu troca em ${texto(d.funcao) ?? 'uma função'}${dataCurta(d.data).replace(' para ', ' de ')}`;
    case 'pedir_disponibilidade:pedidos_disponibilidade': return `pediu a todos os dias em que não podem em ${typeof d.mes === 'string' ? nomeDoMes(d.mes) : 'um mês'}`;
    case 'apagar:pedidos_disponibilidade': return `apagou o pedido de disponibilidade de ${typeof d.mes === 'string' ? nomeDoMes(d.mes) : 'um mês'}`;
    case 'responder_disponibilidade:pedidos_disponibilidade': return `marcou os dias em que não pode em ${typeof d.mes === 'string' ? nomeDoMes(d.mes) : 'um mês'}`;
    case 'presenca:escalas': return d.presente === null ? `desmarcou a chamada de ${texto(d.quem) ?? 'alguém'}`
      : `marcou na chamada que ${texto(d.quem) ?? 'alguém'} ${d.presente ? 'veio' : 'faltou'} (${texto(d.funcao) ?? 'escala'})`;
    case 'criar:equipes': return `criou a equipe${aspas(d.nome)}`;
    case 'alterar:equipes': return `mudou a equipe${aspas(d.nome)}`;
    case 'apagar:equipes': return `apagou a equipe${aspas(d.nome)}`;
    case 'cobrar:cultos': return `cobrou a resposta de ${Number(d.avisados) === 1 ? '1 pessoa' : `${Number(d.avisados) || 0} pessoas`} da escala${dataCurta(d.data).replace(' para ', ' de ')}`;
    case 'publicar_escala:cultos': return `publicou a escala${dataCurta(d.data).replace(' para ', ' de ')} (${Number(d.pessoas) === 1 ? '1 pessoa' : `${Number(d.pessoas) || 0} pessoas`})`;
    case 'cancelar_troca:escalas': return 'desistiu da troca: vai poder tocar';
    case 'assumir_troca:escalas': return `assumiu ${texto(d.funcao) ?? 'a vaga'} no lugar de ${texto(d.de) ?? 'alguém'}`;
    case 'criar:cultos': return `criou ${nomeDoEncontro(d.tipo)}${aspas(d.titulo)}${dataCurta(d.data)}`;
    case 'alterar:cultos': return d.data ? `mudou a data de ${nomeDoEncontro(d.tipo)}${dataCurta(d.data)}` : `alterou ${nomeDoEncontro(d.tipo)}${aspas(d.titulo)}`;
    case 'restaurar:cultos': return `trouxe de volta da lixeira ${nomeDoEncontro(d.tipo)}${aspas(d.titulo)}${dataCurta(d.data).replace(' para ', ' de ')}`;
    case 'apagar:cultos': return `cancelou ${nomeDoEncontro(d.tipo)}${aspas(d.titulo)}${dataCurta(d.data).replace(' para ', ' de ')}`;
    case 'criar:igrejas': return `criou a igreja${aspas(d.nome)}`;
    case 'alterar:igrejas': return d.cor !== undefined ? 'mudou a cor da igreja' : 'alterou a igreja';
    case 'definir_instrumentos:igrejas': return 'atualizou os instrumentos da igreja';
    case 'criar:convites': return 'gerou um convite para a igreja';
    case 'aceitar_convite:membros': return 'entrou na igreja pelo convite';
    case 'mudar_papel:membros': return `mudou ${nomeMembro ?? 'alguém'} para ${PAPEL[String(d.papel)] ?? String(d.papel)}`;
    case 'remover:membros': return `tirou ${texto(d.nome) ?? 'alguém'} da igreja`;
    case 'sair:membros': return 'saiu da igreja';
    case 'definir_roteiro:cultos': return `montou o roteiro ${nomeDoEncontro(d.tipo).replace(/^um /, 'do ')}${aspas(d.titulo)}${dataCurta(d.data).replace(' para ', ' de ')}`;
    case 'criar:recados': return `${d.agendadoPara ? 'agendou' : 'deixou'} um recado no mural${d.fixado ? ' (fixado)' : ''}`;
    case 'fixar:recados': return 'fixou um recado no mural';
    case 'editar:recados': return 'corrigiu um recado do mural';
    case 'reagendar:recados': return 'mudou a hora de um recado agendado do mural';
    case 'publicar:recados': return 'publicou agora um recado que estava agendado';
    case 'soltar:recados': return 'soltou um recado do topo do mural';
    case 'apagar:recados': return 'apagou um recado do mural';
    case 'lembrar:recados': return `lembrou ${d.avisados === 1 ? '1 pessoa' : `${d.avisados ?? 'as'} pessoas`} de abrir um recado do mural`;
    case 'criar:indisponibilidades': return texto(d.quem) ? `marcou dias em que ${texto(d.quem)} não pode tocar` : 'marcou dias em que não pode tocar';
    case 'criar:escalas_fixas': {
      const regra = typeof d.recorrencia === 'string' ? lerRegraFixa(d.recorrencia) : null;
      return `deu a ${nomeMembro ?? 'alguém'} lugar fixo n${String(d.instrumento) === 'voz' || String(d.instrumento) === 'guitarra' || String(d.instrumento) === 'bateria' ? 'a' : 'o'} ${INSTRUMENTO[String(d.instrumento)] ?? 'instrumento'}${regra ? `: ${descreverRegraFixa(regra).toLowerCase()}` : ''}`;
    }
    case 'apagar:escalas_fixas': return 'tirou um lugar fixo da escala';
    case 'definir_membros:ministerios': return 'mudou quem participa de um ministério';
    case 'duplicar:ministerios': return `criou o ministério ${String(d.ministerio ?? '')} a partir de ${String(d.de ?? 'outro')}`;
    case 'fixar:conversa_mensagens': return `fixou uma mensagem no topo da conversa${typeof d.ministerio === 'string' ? ` do ${d.ministerio}` : ''}`;
    case 'lembrar:conversa_enquetes': return `lembrou ${d.avisados === 1 ? '1 pessoa' : `${d.avisados ?? 'as'} pessoas`} de votar numa enquete${typeof d.ministerio === 'string' ? ` do ${d.ministerio}` : ''}`;
    case 'desafixar:conversa_mensagens': return `tirou a mensagem fixada da conversa${typeof d.ministerio === 'string' ? ` do ${d.ministerio}` : ''}`;
    case 'apagar:ministerios': return `apagou o ministério ${typeof d.ministerio === 'string' ? d.ministerio : ''}`.trim();
    case 'restaurar:ministerios': return `trouxe de volta da lixeira o ministério ${typeof d.ministerio === 'string' ? d.ministerio : ''}`.trim();
    case 'anotar:membros': return `escreveu uma nota sobre ${nomeMembro ?? 'alguém'}`;
    case 'mover:ministerios': return `passou ${nomeMembro ?? 'alguém'} do ${String(d.de ?? 'outro ministério')} para o ${String(d.para ?? 'outro')}`;
    case 'sair:ministerios': return `saiu do ministério ${typeof d.ministerio === 'string' ? d.ministerio : ''}`.trim();
    case 'acrescentar_instrumento:ministerios': return `marcou ${INSTRUMENTO[String(d.instrumento)] ?? 'um instrumento'} para ${nomeMembro ?? 'alguém'} num ministério`;
    case 'avisar_repertorio:cultos': return `avisou ${Number(d.avisados) === 1 ? '1 pessoa' : `${Number(d.avisados) || 0} pessoas`} do repertório${dataCurta(d.data).replace(' para ', ' de ')}`;
    case 'definir_repertorio:repertorios': return 'montou o repertório de um culto';
    case 'criar:aulas_indicadas': return `indicou a aula${aspas(d.titulo)} para ${nomeMembro ?? 'alguém'}`;
    case 'apagar:aulas_indicadas': return `retirou a indicação da aula${aspas(d.titulo)} para ${nomeMembro ?? 'alguém'}`;
    case 'sugerir:musicas': return `sugeriu a música${aspas(d.titulo)}`;
    case 'situacao:musicas': return d.situacao === 'guardada' ? `guardou a música${aspas(d.titulo)}` : d.situacao === 'aprendendo' ? `marcou que a banda está aprendendo${aspas(d.titulo)}` : `pôs de volta no repertório da igreja${aspas(d.titulo)}`;
    case 'combinar_batida:musicas': {
      const tipo = d.instrumento === 'bateria' ? 'levada' : 'batida';
      const quem = { violao: ' do violão', guitarra: ' da guitarra', baixo: ' do baixo' }[String(d.instrumento)] ?? '';
      return texto(d.batida) ? `combinou a ${tipo}${quem}${aspas(d.batida)} para a música${aspas(d.titulo)}` : `voltou à ${tipo} comum${quem} na música${aspas(d.titulo)}`;
    }
    case 'dispensar_sugestao:musicas': return `tirou das sugestões a música${aspas(d.titulo)}`;
    case 'juntar:musicas': return `juntou o cadastro repetido da música${aspas(d.titulo)}`;
    case 'criar_lote:musicas': return d.quantas === 1 ? 'cadastrou 1 música pela lista' : `cadastrou ${Number(d.quantas) || 'várias'} músicas de uma vez`;
    case 'momentos:musicas': return d.quantas === 1 ? 'mudou o momento do culto de 1 música' : `mudou o momento do culto de ${Number(d.quantas) || 'várias'} músicas`;
    case 'publicar_comunidade:publicacoes': return 'mandou uma música para a comunidade';
    case 'retirar_comunidade:publicacoes': return 'retirou uma música da comunidade';
    case 'salvar_letra:versao_letras': return 'salvou a letra de uma música';
    case 'retirar:versao_letras': return 'retirou a letra de uma música a pedido de quem tem o direito';
    case 'anexar:versao_partituras': return `anexou a partitura${aspas(d.nome)}`;
    case 'anexar:telao_imagens': return `guardou a imagem do telão${aspas(d.nome)}`;
    case 'retirar:versao_partituras': return 'retirou uma partitura a pedido de quem tem o direito';
    case 'atualizar:assinaturas': {
      const plano = buscarPlano(String(d.plano))?.nome ?? 'da igreja';
      if (d.situacao === 'encerrada') return `registrou o fim da assinatura do plano ${plano}`;
      if (d.situacao === 'atrasada') return `registrou um pagamento atrasado do plano ${plano}`;
      if (d.situacao === 'processando') return `está confirmando o pagamento do plano ${plano}`;
      return d.cancelaNoFim ? `registrou o cancelamento do plano ${plano}, que vale até o fim do período` : `registrou a assinatura do plano ${plano}`;
    }
    default: break;
  }
  const sujeito = SUJEITO[entidade] ?? entidade.replace(/_/g, ' ');
  const nome = aspas(d.titulo ?? d.nome);
  if (acao === 'criar') return `criou ${sujeito}${nome}`.replace(/^criou a música/, 'cadastrou a música');
  if (acao === 'alterar') return `alterou ${sujeito}${nome}`;
  if (acao === 'apagar') return `apagou ${sujeito}${nome}`;
  return `${acao.replace(/_/g, ' ')} (${sujeito})`;
}

const PAPEL: Record<string, string> = { lider: 'liderança', admin: 'administração', musico: 'músico', aluno: 'aluno', professor: 'professor' };

function nomeDoEncontro(tipo: unknown): string {
  return tipo === 'ensaio' ? 'um ensaio' : tipo === 'evento' ? 'um evento' : 'um culto';
}

/**
 * Histórico da igreja, do mais novo para o mais velho. Roda dentro de comContexto (o RLS
 * só deixa ler a auditoria da igreja do contexto).
 */
export async function listarHistorico(tx: Transacao, opcoes: { antes?: string; limite: number }): Promise<ListaHistorico> {
  // Cursor "data|id" com a hora exata do banco (microssegundos): várias linhas da mesma transação têm a mesma hora.
  const [quandoCursor, idCursor] = (opcoes.antes ?? '').split('|');
  const cursorValido = /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(quandoCursor ?? '')
    && /^[0-9a-f-]{36}$/i.test(idCursor ?? '');
  const filtro = cursorValido
    ? sql`(${auditoria.criadoEm}, ${auditoria.id}) < (${quandoCursor}::timestamptz, ${idCursor}::uuid)`
    : undefined;
  const linhas = await tx.select({
    id: auditoria.id, quando: auditoria.criadoEm, cursor: sql<string>`to_char(${auditoria.criadoEm} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`, acao: auditoria.acao, entidade: auditoria.entidade,
    depois: auditoria.depois, via: auditoria.via, nome: usuarios.nome, avatar: usuarios.avatar,
  })
    .from(auditoria)
    .leftJoin(usuarios, eq(usuarios.id, auditoria.usuarioId))
    .where(filtro)
    .orderBy(desc(auditoria.criadoEm), desc(auditoria.id))
    .limit(opcoes.limite + 1);
  const pagina = linhas.slice(0, opcoes.limite);

  const ids = [...new Set(pagina.flatMap((l) => {
    const m = (l.depois as Dados)?.membroId;
    return typeof m === 'string' ? [m] : [];
  }))];
  const nomes = new Map<string, string>();
  if (ids.length) {
    const ms = await tx.select({ id: membros.id, nome: usuarios.nome }).from(membros)
      .innerJoin(usuarios, eq(usuarios.id, membros.usuarioId)).where(inArray(membros.id, ids));
    for (const m of ms) nomes.set(m.id, m.nome);
  }

  const itens: ItemHistorico[] = pagina.map((l) => ({
    id: l.id,
    quando: l.quando.toISOString(),
    quem: l.nome ? { nome: l.nome, avatar: l.avatar } : null,
    frase: fraseDoHistorico(l.acao, l.entidade, l.depois as Dados, nomes),
    acao: l.acao,
    entidade: l.entidade,
    via: l.via,
  }));
  return { itens, proximo: linhas.length > opcoes.limite ? `${pagina.at(-1)!.cursor}|${pagina.at(-1)!.id}` : null };
}
