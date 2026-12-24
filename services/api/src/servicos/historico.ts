import type { ItemHistorico, ListaHistorico } from '@mgb/contratos';
import { desc, eq, inArray, sql } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { auditoria, membros, usuarios } from '../db/esquema/index.js';
import { buscarPlano, descreverRegraFixa, lerRegraFixa, nomeDoMes } from '@mgb/contratos';
import { traduzirAviso } from '../idioma/push.js';
import { emTres, type Idioma } from './pagina.js';

/** Nome de instrumento ou regra que veio pronto em português. */
const traduzida = (frase: string, idioma: Idioma) => (idioma === 'pt' ? frase : traduzirAviso(frase, idioma === 'es' ? 0 : 1));

type Tres = readonly [pt: string, es: string, en: string];

const INSTRUMENTO: Record<string, Tres> = {
  voz: ['voz', 'voz', 'vocals'], teclado: ['teclado', 'teclado', 'keys'], violao: ['violão', 'guitarra acústica', 'acoustic guitar'],
  guitarra: ['guitarra', 'guitarra eléctrica', 'electric guitar'], baixo: ['baixo', 'bajo', 'bass'], bateria: ['bateria', 'batería', 'drums'],
  outro: ['outro instrumento', 'otro instrumento', 'another instrument'],
};
const SUJEITO: Record<string, Tres> = {
  musicas: ['a música', 'la canción', 'the song'], musica_versoes: ['uma versão de música', 'una versión de canción', 'a song version'],
  repertorios: ['o repertório', 'el repertorio', 'the setlist'], ministerios: ['o ministério', 'el ministerio', 'the ministry'],
  cultos: ['um culto', 'un culto', 'a service'], igrejas: ['a igreja', 'la iglesia', 'the church'], convites: ['um convite', 'una invitación', 'an invite'],
  publicacoes: ['uma música na comunidade', 'una canción en la comunidad', 'a song in the community'],
  versao_letras: ['a letra de uma música', 'la letra de una canción', 'a song\'s lyrics'], versao_partituras: ['a partitura', 'la partitura', 'the sheet music'],
  telao_imagens: ['a imagem do telão', 'la imagen de la pantalla', 'the screen image'],
};
const PAPEL: Record<string, Tres> = {
  lider: ['liderança', 'liderazgo', 'leader'], admin: ['administração', 'administración', 'administrator'], musico: ['músico', 'músico', 'musician'],
  aluno: ['aluno', 'alumno', 'student'], professor: ['professor', 'profesor', 'teacher'],
};
const COLUNA = { pt: 0, es: 1, en: 2 } as const;
const LOCALE = { pt: 'pt-BR', es: 'es-419', en: 'en-US' } as const;

type Dados = Record<string, unknown> | null;

const texto = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
const aspas = (v: unknown) => (texto(v) ? ` “${texto(v)}”` : '');

function dataCurta(v: unknown, idioma: Idioma): string {
  if (typeof v !== 'string') return '';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString(LOCALE[idioma], { timeZone: 'America/Sao_Paulo', weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function nomeDoEncontro(tipo: unknown, idioma: Idioma): string {
  const t = emTres(idioma);
  return tipo === 'ensaio' ? t('um ensaio', 'un ensayo', 'a rehearsal') : tipo === 'evento' ? t('um evento', 'un evento', 'an event') : t('um culto', 'un culto', 'a service');
}

/**
 * Frase do histórico a partir da linha de auditoria, no idioma pedido. Usa só campos conhecidos de `depois`:
 * nunca devolve o JSON cru (o contato de convidado, por exemplo, não sai daqui).
 */
export function fraseDoHistorico(acao: string, entidade: string, depois: Dados, nomes: Map<string, string>, idioma: Idioma = 'pt'): string {
  const t = emTres(idioma);
  const tres = (v: Tres) => v[COLUNA[idioma]];
  const d = depois ?? {};
  const nomeMembro = typeof d.membroId === 'string' ? nomes.get(d.membroId) : undefined;
  const alguem = t('alguém', 'alguien', 'someone');
  const membro = nomeMembro ?? alguem;
  const convidado = d.convidado && typeof d.convidado === 'object' ? texto((d.convidado as Dados)?.nome) : null;
  const porEmail = d.por === 'e-mail' ? t(' pelo e-mail', ' por correo', ' by email') : '';
  const quando = dataCurta(d.data, idioma);
  /** " para sáb., 12/10": o dia em que o encontro vai ser. */
  const para = quando ? ` ${t('para', 'para', 'for')} ${quando}` : '';
  /** " de sáb., 12/10": o encontro daquele dia. */
  const de = quando ? ` ${t('de', 'del', 'on')} ${quando}` : '';
  const encontro = nomeDoEncontro(d.tipo, idioma);
  const pessoas = (n: number) => (n === 1 ? t('1 pessoa', '1 persona', '1 person') : t(`${n} pessoas`, `${n} personas`, `${n} people`));
  const lembrados = typeof d.avisados === 'number' ? pessoas(d.avisados) : t('as pessoas', 'las personas', 'people');
  const mes = typeof d.mes === 'string'
    ? (idioma === 'pt' ? nomeDoMes(d.mes) : new Date(`${d.mes.slice(0, 7)}-15T12:00:00Z`).toLocaleString(LOCALE[idioma], { month: 'long', year: 'numeric', timeZone: 'UTC' }))
    : t('um mês', 'un mes', 'a month');
  const ministerio = typeof d.ministerio === 'string' ? d.ministerio : '';
  const noMinisterio = ministerio ? t(` do ${ministerio}`, ` de ${ministerio}`, ` of ${ministerio}`) : '';
  const titulo = aspas(d.titulo);
  switch (`${acao}:${entidade}`) {
    case 'escalar:escalas': {
      const quem = nomeMembro ?? (convidado ? `${convidado} (${t('de fora', 'de fuera', 'guest')})` : alguem);
      const funcao = texto(d.funcao);
      return t(`escalou ${quem}`, `programó a ${quem}`, `scheduled ${quem}`) + (funcao ? ` ${t('em', 'en', 'on')} ${traduzida(funcao, idioma)}` : '')
        + (d.aprendiz === true ? t(' como aprendiz', ' como aprendiz', ' as a learner') : '') + (d.rascunho === true ? t(' (rascunho)', ' (borrador)', ' (draft)') : '');
    }
    case 'desescalar:escalas': return t('tirou alguém da escala', 'quitó a alguien de la programación', 'removed someone from the schedule');
    case 'confirmado:escalas': return `${t('confirmou a escala', 'confirmó su participación', 'confirmed for the schedule')}${porEmail}`;
    case 'recusado:escalas': return `${t('recusou a escala', 'rechazó la programación', 'declined the schedule')}${porEmail}`;
    case 'pedir_troca:escalas': {
      const funcao = texto(d.funcao) ? traduzida(texto(d.funcao)!, idioma) : t('uma função', 'una función', 'a role');
      return `${t('pediu troca em', 'pidió reemplazo en', 'asked for a swap on')} ${funcao}${de}`;
    }
    case 'pedir_disponibilidade:pedidos_disponibilidade':
      return t(`pediu a todos os dias em que não podem em ${mes}`, `pidió a todos los días en que no pueden en ${mes}`, `asked everyone for the days they can't make in ${mes}`);
    case 'apagar:pedidos_disponibilidade':
      return t(`apagou o pedido de disponibilidade de ${mes}`, `borró el pedido de disponibilidad de ${mes}`, `deleted the availability request for ${mes}`);
    case 'responder_disponibilidade:pedidos_disponibilidade':
      return t(`marcou os dias em que não pode em ${mes}`, `marcó los días en que no puede en ${mes}`, `marked the days they can't make in ${mes}`);
    case 'presenca:escalas': {
      const quem = texto(d.quem) ?? alguem;
      if (d.presente === null) return t(`desmarcou a chamada de ${quem}`, `quitó la asistencia de ${quem}`, `cleared the attendance for ${quem}`);
      const funcao = texto(d.funcao) ? traduzida(texto(d.funcao)!, idioma) : t('escala', 'programación', 'schedule');
      return d.presente ? t(`marcou na chamada que ${quem} veio (${funcao})`, `marcó que ${quem} asistió (${funcao})`, `marked ${quem} as present (${funcao})`)
        : t(`marcou na chamada que ${quem} faltou (${funcao})`, `marcó que ${quem} faltó (${funcao})`, `marked ${quem} as absent (${funcao})`);
    }
    case 'criar:equipes': return `${t('criou a equipe', 'creó el equipo', 'created the team')}${aspas(d.nome)}`;
    case 'alterar:equipes': return `${t('mudou a equipe', 'cambió el equipo', 'changed the team')}${aspas(d.nome)}`;
    case 'apagar:equipes': return `${t('apagou a equipe', 'borró el equipo', 'deleted the team')}${aspas(d.nome)}`;
    case 'cobrar:cultos': {
      const n = pessoas(Number(d.avisados) || 0);
      return `${t(`cobrou a resposta de ${n} da escala`, `recordó responder a ${n} de la programación`, `asked ${n} on the schedule to reply`)}${de}`;
    }
    case 'publicar_escala:cultos': return `${t('publicou a escala', 'publicó la programación', 'published the schedule')}${de} (${pessoas(Number(d.pessoas) || 0)})`;
    case 'cancelar_troca:escalas': return t('desistiu da troca: vai poder tocar', 'canceló el reemplazo: sí podrá tocar', 'canceled the swap: can play after all');
    case 'assumir_troca:escalas': {
      const funcao = texto(d.funcao) ? traduzida(texto(d.funcao)!, idioma) : t('a vaga', 'el puesto', 'the spot');
      const antes = texto(d.de) ?? alguem;
      return t(`assumiu ${funcao} no lugar de ${antes}`, `tomó ${funcao} en lugar de ${antes}`, `took over ${funcao} from ${antes}`);
    }
    case 'criar:cultos': return `${t('criou', 'creó', 'created')} ${encontro}${titulo}${para}`;
    case 'alterar:cultos': return d.data ? `${t('mudou a data de', 'cambió la fecha de', 'changed the date of')} ${encontro}${para}` : `${t('alterou', 'modificó', 'edited')} ${encontro}${titulo}`;
    case 'restaurar:cultos': return `${t('trouxe de volta da lixeira', 'recuperó de la papelera', 'restored from the trash')} ${encontro}${titulo}${de}`;
    case 'apagar:cultos': return `${t('cancelou', 'canceló', 'canceled')} ${encontro}${titulo}${de}`;
    case 'criar:igrejas': return `${t('criou a igreja', 'creó la iglesia', 'created the church')}${aspas(d.nome)}`;
    case 'alterar:igrejas': return d.cor !== undefined ? t('mudou a cor da igreja', 'cambió el color de la iglesia', 'changed the church color') : t('alterou a igreja', 'modificó la iglesia', 'edited the church');
    case 'definir_instrumentos:igrejas': return t('atualizou os instrumentos da igreja', 'actualizó los instrumentos de la iglesia', 'updated the church instruments');
    case 'criar:convites': return t('gerou um convite para a igreja', 'generó una invitación a la iglesia', 'created a church invite');
    case 'aceitar_convite:membros': return t('entrou na igreja pelo convite', 'entró en la iglesia con la invitación', 'joined the church with the invite');
    case 'mudar_papel:membros': {
      const papel = PAPEL[String(d.papel)] ? tres(PAPEL[String(d.papel)]!) : String(d.papel);
      return t(`mudou ${membro} para ${papel}`, `cambió a ${membro} a ${papel}`, `changed ${membro} to ${papel}`);
    }
    case 'remover:membros': {
      const quem = texto(d.nome) ?? alguem;
      return t(`tirou ${quem} da igreja`, `quitó a ${quem} de la iglesia`, `removed ${quem} from the church`);
    }
    case 'sair:membros': return t('saiu da igreja', 'salió de la iglesia', 'left the church');
    case 'definir_roteiro:cultos': {
      const qual = d.tipo === 'ensaio' ? t('do ensaio', 'del ensayo', 'for a rehearsal') : d.tipo === 'evento' ? t('do evento', 'del evento', 'for an event') : t('do culto', 'del culto', 'for a service');
      return `${t('montou o roteiro', 'armó el guion', 'built the run of show')} ${qual}${titulo}${de}`;
    }
    case 'criar:recados': return (d.agendadoPara ? t('agendou um recado no mural', 'programó un aviso en el tablón', 'scheduled a notice on the board')
      : t('deixou um recado no mural', 'dejó un aviso en el tablón', 'posted a notice on the board')) + (d.fixado ? t(' (fixado)', ' (fijado)', ' (pinned)') : '');
    case 'fixar:recados': return t('fixou um recado no mural', 'fijó un aviso en el tablón', 'pinned a notice on the board');
    case 'editar:recados': return t('corrigiu um recado do mural', 'corrigió un aviso del tablón', 'edited a board notice');
    case 'reagendar:recados': return t('mudou a hora de um recado agendado do mural', 'cambió la hora de un aviso programado', 'changed the time of a scheduled notice');
    case 'publicar:recados': return t('publicou agora um recado que estava agendado', 'publicó ahora un aviso que estaba programado', 'published a scheduled notice now');
    case 'soltar:recados': return t('soltou um recado do topo do mural', 'desfijó un aviso del tablón', 'unpinned a board notice');
    case 'apagar:recados': return t('apagou um recado do mural', 'borró un aviso del tablón', 'deleted a board notice');
    case 'lembrar:recados': return t(`lembrou ${lembrados} de abrir um recado do mural`, `recordó a ${lembrados} abrir un aviso del tablón`, `reminded ${lembrados} to open a board notice`);
    case 'criar:indisponibilidades': {
      const quem = texto(d.quem);
      return quem ? t(`marcou dias em que ${quem} não pode tocar`, `marcó días en que ${quem} no puede tocar`, `marked days ${quem} can't play`)
        : t('marcou dias em que não pode tocar', 'marcó días en que no puede tocar', 'marked days they can\'t play');
    }
    case 'criar:escalas_fixas': {
      const regra = typeof d.recorrencia === 'string' ? lerRegraFixa(d.recorrencia) : null;
      const chave = String(d.instrumento);
      const instrumento = INSTRUMENTO[chave] ? tres(INSTRUMENTO[chave]!) : t('instrumento', 'instrumento', 'an instrument');
      const no = chave === 'voz' || chave === 'guitarra' || chave === 'bateria' ? 'na' : 'no';
      const quais = regra ? `: ${traduzida(descreverRegraFixa(regra), idioma).toLowerCase()}` : '';
      return t(`deu a ${membro} lugar fixo ${no} ${instrumento}${quais}`, `dio a ${membro} un puesto fijo en ${instrumento}${quais}`, `gave ${membro} a fixed spot on ${instrumento}${quais}`);
    }
    case 'apagar:escalas_fixas': return t('tirou um lugar fixo da escala', 'quitó un puesto fijo de la programación', 'removed a fixed spot from the schedule');
    case 'definir_membros:ministerios': return t('mudou quem participa de um ministério', 'cambió quién participa en un ministerio', 'changed who is in a ministry');
    case 'duplicar:ministerios': {
      const novo = String(d.ministerio ?? ''); const origem = String(d.de ?? t('outro', 'otro', 'another'));
      return t(`criou o ministério ${novo} a partir de ${origem}`, `creó el ministerio ${novo} a partir de ${origem}`, `created the ${novo} ministry from ${origem}`);
    }
    case 'fixar:conversa_mensagens': return `${t('fixou uma mensagem no topo da conversa', 'fijó un mensaje en la conversación', 'pinned a message in the chat')}${noMinisterio}`;
    case 'lembrar:conversa_enquetes':
      return `${t(`lembrou ${lembrados} de votar numa enquete`, `recordó a ${lembrados} votar en una encuesta`, `reminded ${lembrados} to vote in a poll`)}${noMinisterio}`;
    case 'desafixar:conversa_mensagens': return `${t('tirou a mensagem fixada da conversa', 'desfijó el mensaje de la conversación', 'unpinned the chat message')}${noMinisterio}`;
    case 'apagar:ministerios': return `${t('apagou o ministério', 'borró el ministerio', 'deleted the ministry')} ${ministerio}`.trim();
    case 'restaurar:ministerios': return `${t('trouxe de volta da lixeira o ministério', 'recuperó de la papelera el ministerio', 'restored from the trash the ministry')} ${ministerio}`.trim();
    case 'anotar:membros': return t(`escreveu uma nota sobre ${membro}`, `escribió una nota sobre ${membro}`, `wrote a note about ${membro}`);
    case 'mover:ministerios': {
      const origem = String(d.de ?? t('outro ministério', 'otro ministerio', 'another ministry')); const destino = String(d.para ?? t('outro', 'otro', 'another'));
      return t(`passou ${membro} do ${origem} para o ${destino}`, `pasó a ${membro} de ${origem} a ${destino}`, `moved ${membro} from ${origem} to ${destino}`);
    }
    case 'sair:ministerios': return `${t('saiu do ministério', 'salió del ministerio', 'left the ministry')} ${ministerio}`.trim();
    case 'acrescentar_instrumento:ministerios': {
      const instrumento = INSTRUMENTO[String(d.instrumento)] ? tres(INSTRUMENTO[String(d.instrumento)]!) : t('um instrumento', 'un instrumento', 'an instrument');
      return t(`marcou ${instrumento} para ${membro} num ministério`, `marcó ${instrumento} para ${membro} en un ministerio`, `added ${instrumento} for ${membro} in a ministry`);
    }
    case 'avisar_repertorio:cultos': {
      const n = pessoas(Number(d.avisados) || 0);
      return `${t(`avisou ${n} do repertório`, `avisó a ${n} del repertorio`, `told ${n} about the setlist`)}${de}`;
    }
    case 'definir_repertorio:repertorios': return t('montou o repertório de um culto', 'armó el repertorio de un culto', 'built the setlist for a service');
    case 'criar:aulas_indicadas': return t(`indicou a aula${titulo} para ${membro}`, `recomendó la lección${titulo} a ${membro}`, `suggested the lesson${titulo} to ${membro}`);
    case 'apagar:aulas_indicadas': return t(`retirou a indicação da aula${titulo} para ${membro}`, `retiró la recomendación de la lección${titulo} a ${membro}`, `withdrew the lesson${titulo} suggested to ${membro}`);
    case 'sugerir:musicas': return `${t('sugeriu a música', 'sugirió la canción', 'suggested the song')}${titulo}`;
    case 'situacao:musicas': return `${d.situacao === 'guardada' ? t('guardou a música', 'archivó la canción', 'archived the song')
      : d.situacao === 'aprendendo' ? t('marcou que a banda está aprendendo', 'marcó que la banda está aprendiendo', 'marked that the band is learning')
        : t('pôs de volta no repertório da igreja', 'devolvió al repertorio de la iglesia', 'put back in the church songs')}${titulo}`;
    case 'combinar_batida:musicas': {
      const bateria = d.instrumento === 'bateria';
      const tipo = bateria ? t('levada', 'ritmo de batería', 'drum groove') : t('batida', 'rasgueo', 'strum pattern');
      const chave = String(d.instrumento);
      const quem = chave === 'violao' ? t(' do violão', ' de la guitarra acústica', ' for acoustic guitar') : chave === 'guitarra' ? t(' da guitarra', ' de la guitarra eléctrica', ' for electric guitar')
        : chave === 'baixo' ? t(' do baixo', ' del bajo', ' for bass') : '';
      const batida = aspas(d.batida);
      return texto(d.batida)
        ? t(`combinou a ${tipo}${quem}${batida} para a música${titulo}`, `acordó el ${tipo}${quem}${batida} para la canción${titulo}`, `set the ${tipo}${quem}${batida} for the song${titulo}`)
        : t(`voltou à ${tipo} comum${quem} na música${titulo}`, `volvió al ${tipo} común${quem} en la canción${titulo}`, `went back to the usual ${tipo}${quem} on the song${titulo}`);
    }
    case 'dispensar_sugestao:musicas': return `${t('tirou das sugestões a música', 'quitó de las sugerencias la canción', 'removed from suggestions the song')}${titulo}`;
    case 'juntar:musicas': return `${t('juntou o cadastro repetido da música', 'unió el registro repetido de la canción', 'merged the duplicate entry of the song')}${titulo}`;
    case 'criar_lote:musicas': {
      const n = Number(d.quantas) || t('várias', 'varias', 'several');
      return d.quantas === 1 ? t('cadastrou 1 música pela lista', 'registró 1 canción desde la lista', 'added 1 song from a list')
        : t(`cadastrou ${n} músicas de uma vez`, `registró ${n} canciones de una vez`, `added ${n} songs at once`);
    }
    case 'momentos:musicas': {
      const n = Number(d.quantas) || t('várias', 'varias', 'several');
      return d.quantas === 1 ? t('mudou o momento do culto de 1 música', 'cambió el momento del culto de 1 canción', 'changed the service moment of 1 song')
        : t(`mudou o momento do culto de ${n} músicas`, `cambió el momento del culto de ${n} canciones`, `changed the service moment of ${n} songs`);
    }
    case 'publicar_comunidade:publicacoes': return t('mandou uma música para a comunidade', 'envió una canción a la comunidad', 'sent a song to the community');
    case 'retirar_comunidade:publicacoes': return t('retirou uma música da comunidade', 'retiró una canción de la comunidad', 'withdrew a song from the community');
    case 'salvar_letra:versao_letras': return t('salvou a letra de uma música', 'guardó la letra de una canción', 'saved the lyrics of a song');
    case 'retirar:versao_letras': return t('retirou a letra de uma música a pedido de quem tem o direito', 'retiró la letra de una canción a pedido del titular de los derechos', 'removed a song\'s lyrics at the rights holder\'s request');
    case 'anexar:versao_partituras': return `${t('anexou a partitura', 'adjuntó la partitura', 'attached the sheet music')}${aspas(d.nome)}`;
    case 'anexar:telao_imagens': return `${t('guardou a imagem do telão', 'guardó la imagen de la pantalla', 'saved the screen image')}${aspas(d.nome)}`;
    case 'retirar:versao_partituras': return t('retirou uma partitura a pedido de quem tem o direito', 'retiró una partitura a pedido del titular de los derechos', 'removed sheet music at the rights holder\'s request');
    case 'atualizar:assinaturas': {
      const plano = buscarPlano(String(d.plano))?.nome ?? t('da igreja', 'de la iglesia', 'for the church');
      if (d.situacao === 'encerrada') return t(`registrou o fim da assinatura do plano ${plano}`, `registró el fin de la suscripción del plan ${plano}`, `recorded the end of the ${plano} subscription`);
      if (d.situacao === 'atrasada') return t(`registrou um pagamento atrasado do plano ${plano}`, `registró un pago atrasado del plan ${plano}`, `recorded a late payment for the ${plano} plan`);
      if (d.situacao === 'processando') return t(`está confirmando o pagamento do plano ${plano}`, `está confirmando el pago del plan ${plano}`, `is confirming the payment for the ${plano} plan`);
      return d.cancelaNoFim
        ? t(`registrou o cancelamento do plano ${plano}, que vale até o fim do período`, `registró la cancelación del plan ${plano}, válido hasta el fin del período`, `recorded the cancellation of the ${plano} plan, valid until the end of the period`)
        : t(`registrou a assinatura do plano ${plano}`, `registró la suscripción del plan ${plano}`, `recorded the ${plano} subscription`);
    }
    default: break;
  }
  const sujeito = SUJEITO[entidade] ? tres(SUJEITO[entidade]!) : entidade.replace(/_/g, ' ');
  const nome = aspas(d.titulo ?? d.nome);
  if (acao === 'criar') return entidade === 'musicas' ? `${t('cadastrou a música', 'registró la canción', 'added the song')}${nome}` : `${t('criou', 'creó', 'created')} ${sujeito}${nome}`;
  if (acao === 'alterar') return `${t('alterou', 'modificó', 'edited')} ${sujeito}${nome}`;
  if (acao === 'apagar') return `${t('apagou', 'borró', 'deleted')} ${sujeito}${nome}`;
  return `${acao.replace(/_/g, ' ')} (${sujeito})`;
}

/**
 * Histórico da igreja, do mais novo para o mais velho. Roda dentro de comContexto (o RLS
 * só deixa ler a auditoria da igreja do contexto).
 */
export async function listarHistorico(tx: Transacao, opcoes: { antes?: string; limite: number; idioma?: Idioma }): Promise<ListaHistorico> {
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
    frase: fraseDoHistorico(l.acao, l.entidade, l.depois as Dados, nomes, opcoes.idioma),
    acao: l.acao,
    entidade: l.entidade,
    via: l.via,
  }));
  return { itens, proximo: linhas.length > opcoes.limite ? `${pagina.at(-1)!.cursor}|${pagina.at(-1)!.id}` : null };
}
