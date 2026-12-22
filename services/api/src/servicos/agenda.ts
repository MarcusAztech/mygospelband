import { createHmac, timingSafeEqual } from 'node:crypto';
import { fraseDaChegada, type ItemRepertorio } from '@mgb/contratos';

/** Assinatura do link da agenda: muda quando a versão muda (link antigo deixa de valer). */
export function assinaturaAgenda(segredo: string, usuarioId: string, versao: number): string {
  return createHmac('sha256', segredo).update(`agenda:${usuarioId}:${versao}`).digest('base64url').slice(0, 32);
}

export function conferirAgenda(segredo: string, usuarioId: string, versao: number | null, t: string): boolean {
  if (versao === null || versao <= 0) return false;
  const certo = Buffer.from(assinaturaAgenda(segredo, usuarioId, versao));
  const veio = Buffer.from(t);
  return certo.length === veio.length && timingSafeEqual(certo, veio);
}

/** Endereço do arquivo .ics: /v1/agenda/<id>-<assinatura>.ics */
export function urlAgenda(urlPublica: string, segredo: string, usuarioId: string, versao: number): string {
  return `${urlPublica.replace(/\/$/, '')}/v1/agenda/${usuarioId}-${assinaturaAgenda(segredo, usuarioId, versao)}.ics`;
}

export interface EventoAgenda {
  escala_id: string;
  culto_id: string;
  data: Date | string;
  local: string | null;
  funcao: string;
  confirmacao: 'pendente' | 'confirmado' | 'recusado';
  igreja: string;
  ministerio: string | null;
  equipe: string | null;
  alterado_em: Date | string;
  tipo_evento?: 'culto' | 'ensaio' | 'evento';
  titulo?: string | null;
  chegada_min?: number | null;
  observacao?: string | null;
  /** Músicas do encontro (só dos próximos), para a agenda já mostrar o que ensaiar. */
  repertorio?: ItemRepertorio[];
}

/** Texto do iCalendar: escapa \, ; , e quebras de linha (RFC 5545, 3.3.11). */
const escapar = (t: string) => t.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/** Data em UTC no formato 20261227T220000Z. */
const utc = (d: Date | string) => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

/** Quebra linhas maiores que 75 bytes, continuando com um espaço (RFC 5545, 3.1). */
export function dobrar(linha: string): string {
  const bytes = Buffer.from(linha, 'utf8');
  if (bytes.length <= 75) return linha;
  const partes: string[] = [];
  let atual = '';
  let tamanho = 0;
  for (const ch of linha) {
    const n = Buffer.byteLength(ch, 'utf8');
    const limite = partes.length === 0 ? 75 : 74;
    if (tamanho + n > limite) { partes.push(atual); atual = ''; tamanho = 0; }
    atual += ch;
    tamanho += n;
  }
  partes.push(atual);
  return partes.join('\r\n ');
}

/** Monta o calendário com uma entrada por escala (duração de 2 horas). */
export function montarIcs(nome: string, eventos: EventoAgenda[], urlPublica: string, agora = new Date()): string {
  const base = urlPublica.replace(/\/$/, '');
  const linhas = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MyGospelBand//Escalas//PT-BR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapar(`Escalas de ${nome.split(' ')[0]} · MyGospelBand`)}`,
    'X-WR-TIMEZONE:America/Sao_Paulo', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H',
  ];
  for (const e of eventos) {
    const inicio = new Date(e.data);
    const fim = new Date(inicio.getTime() + 2 * 3600_000);
    const encontro = e.titulo?.trim() || (e.tipo_evento === 'ensaio' ? 'Ensaio' : e.tipo_evento === 'evento' ? 'Evento' : null);
    const grupo = [encontro, e.ministerio ?? e.igreja].filter(Boolean).join(' · ');
    const situacao = e.confirmacao === 'confirmado' ? 'confirmado' : 'ainda sem resposta';
    const descricao = [`Sua função: ${e.funcao} (${situacao})`, fraseDaChegada(e.data, e.chegada_min),
      e.observacao ? `Recado: ${e.observacao}` : null, e.equipe ? `Equipe: ${e.equipe}` : null,
      e.repertorio?.length ? `Repertório:\n${e.repertorio.slice().sort((a, b) => a.ordem - b.ordem).map((m, i) => `${i + 1}. ${m.titulo}${(m.tom ?? m.versao?.tom) ? ` (${m.tom ?? m.versao?.tom})` : ''}`).join('\n')}` : null,
      `${e.repertorio?.length ? 'Letra, cifra e escala' : 'Repertório e escala'}: ${base}/culto/${e.culto_id}`].filter(Boolean).join('\n');
    linhas.push('BEGIN:VEVENT',
      `UID:${e.escala_id}@mygospelband`,
      `DTSTAMP:${utc(agora)}`,
      `LAST-MODIFIED:${utc(e.alterado_em)}`,
      `DTSTART:${utc(inicio)}`,
      `DTEND:${utc(fim)}`,
      `SUMMARY:${escapar(`${e.funcao} · ${grupo}`)}`,
      ...(e.local ? [`LOCATION:${escapar(e.local)}`] : []),
      `DESCRIPTION:${escapar(descricao)}`,
      `URL:${base}/culto/${e.culto_id}`,
      `STATUS:${e.confirmacao === 'confirmado' ? 'CONFIRMED' : 'TENTATIVE'}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapar(`${e.funcao} · ${grupo}`)}`, 'TRIGGER:-PT2H', 'END:VALARM',
      'END:VEVENT');
  }
  linhas.push('END:VCALENDAR');
  return linhas.map(dobrar).join('\r\n') + '\r\n';
}

// ---------- Agenda da igreja inteira ----------

/** Endereço do .ics da igreja: /v1/agenda-igreja/<id>-<assinatura>.ics (assinatura separada da pessoal). */
export function urlAgendaIgreja(urlPublica: string, segredo: string, igrejaId: string, versao: number): string {
  return `${urlPublica.replace(/\/$/, '')}/v1/agenda-igreja/${igrejaId}-${assinaturaAgenda(segredo, `igreja:${igrejaId}`, versao)}.ics`;
}

export function conferirAgendaIgreja(segredo: string, igrejaId: string, versao: number | null, t: string): boolean {
  return conferirAgenda(segredo, `igreja:${igrejaId}`, versao, t);
}

export interface EncontroAgenda {
  culto_id: string;
  data: Date | string;
  local: string | null;
  tipo_evento: 'culto' | 'ensaio' | 'evento';
  titulo: string | null;
  ministerio: string | null;
  /** "Voz: Ana\nTeclado: Bia" (sem quem recusou). */
  equipe: string | null;
  /** "Grande é o Senhor, Aclame". */
  musicas: string | null;
  alterado_em: Date | string;
  chegada_min?: number | null;
  observacao?: string | null;
}

/** Calendário da igreja: um evento por encontro, com quem toca e o repertório na descrição. */
export function montarIcsIgreja(igreja: string, encontros: EncontroAgenda[], urlPublica: string, agora = new Date()): string {
  const base = urlPublica.replace(/\/$/, '');
  const linhas = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MyGospelBand//Agenda da igreja//PT-BR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapar(`${igreja} · MyGospelBand`)}`,
    'X-WR-TIMEZONE:America/Sao_Paulo', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H',
  ];
  for (const e of encontros) {
    const inicio = new Date(e.data);
    const fim = new Date(inicio.getTime() + 2 * 3600_000);
    const encontro = e.titulo?.trim() || (e.tipo_evento === 'ensaio' ? 'Ensaio' : e.tipo_evento === 'evento' ? 'Evento' : 'Culto');
    const resumo = [encontro, e.ministerio].filter(Boolean).join(' · ');
    const descricao = [
      [fraseDaChegada(e.data, e.chegada_min), e.observacao ? `Recado: ${e.observacao}` : null].filter(Boolean).join('\n') || null,
      e.equipe ? `Quem toca:\n${e.equipe}` : 'Escala ainda sem ninguém.',
      e.musicas ? `Repertório: ${e.musicas}` : null,
      `No app: ${base}/culto/${e.culto_id}`,
    ].filter(Boolean).join('\n\n');
    linhas.push('BEGIN:VEVENT',
      `UID:${e.culto_id}@mygospelband-igreja`,
      `DTSTAMP:${utc(agora)}`,
      `LAST-MODIFIED:${utc(e.alterado_em)}`,
      `DTSTART:${utc(inicio)}`,
      `DTEND:${utc(fim)}`,
      `SUMMARY:${escapar(resumo)}`,
      ...(e.local ? [`LOCATION:${escapar(e.local)}`] : []),
      `DESCRIPTION:${escapar(descricao)}`,
      `URL:${base}/culto/${e.culto_id}`,
      'END:VEVENT');
  }
  linhas.push('END:VCALENDAR');
  return linhas.map(dobrar).join('\r\n') + '\r\n';
}
