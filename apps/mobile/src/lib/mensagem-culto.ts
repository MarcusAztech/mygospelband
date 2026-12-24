import { LOCALE, tr } from '@/lib/idioma';
import { fraseDaChegada, linhasDoRepertorio, soPublicado, type Culto } from '@mgb/contratos';

/*
 * Texto pronto para o grupo do WhatsApp do ministério: data, local, quem toca o quê
 * (agrupando as funções de cada pessoa) e o repertório com tom, versão e um link para ouvir. Sem React Native, para testar.
 */

const MARCA = { confirmado: '✅', pendente: '⏳', recusado: '❌' } as const;

export function dataDoCulto(iso: string, fuso = 'America/Sao_Paulo'): string {
  const d = new Date(iso);
  const dia = new Intl.DateTimeFormat(LOCALE, { timeZone: fuso, weekday: 'long', day: 'numeric', month: 'long' }).format(d);
  const hora = new Intl.DateTimeFormat(LOCALE, { timeZone: fuso, hour: '2-digit', minute: '2-digit' }).format(d);
  return `${dia.charAt(0).toUpperCase()}${dia.slice(1)}, ${hora}`;
}

export function mensagemDoCulto(culto: Culto, opcoes: { titulo?: string | null; link?: string | null } = {}): string {
  const linhas: string[] = [`*${opcoes.titulo ? `${opcoes.titulo} · ` : ''}${dataDoCulto(culto.data)}*`];
  if (culto.local) linhas.push(`📍 ${culto.local}`);
  const chegada = fraseDaChegada(culto.data, culto.chegadaMin);
  if (chegada) linhas.push(`🕐 ${chegada}`);
  if (culto.observacao) linhas.push(`📝 ${culto.observacao}`);

  const pessoas = new Map<string, { nome: string; funcoes: string[]; confirmacao: keyof typeof MARCA }>();
  for (const e of soPublicado(culto).escala) {
    if (e.confirmacao === 'recusado') continue;
    const chave = e.membroId ?? `convidado:${e.nome}`;
    const p = pessoas.get(chave) ?? { nome: e.nome, funcoes: [], confirmacao: e.confirmacao };
    p.funcoes.push(e.aprendiz ? `${tr(e.funcao)}${tr(' (aprendiz)')}` : tr(e.funcao));
    if (e.confirmacao === 'pendente') p.confirmacao = 'pendente';
    pessoas.set(chave, p);
  }
  if (pessoas.size) {
    linhas.push('', `*${tr('Escala')}*`);
    for (const p of pessoas.values()) linhas.push(`${MARCA[p.confirmacao]} ${p.nome.split(' ')[0]}: ${p.funcoes.join(tr(' e '))}`);
  }

  if (culto.repertorio.length) linhas.push('', `*${tr('Repertório')}*`, ...linhasDoRepertorio(culto.repertorio));
  if (opcoes.link) linhas.push('', tr('Detalhes, cifras e confirmação: {0}', opcoes.link));
  return linhas.join('\n');
}

export const linkWhatsappGrupo = (texto: string) => `https://wa.me/?text=${encodeURIComponent(texto)}`;

/** O mesmo resumo para a conversa do ministério: sem os asteriscos do WhatsApp e sem link (já está no app). */
export function mensagemParaConversa(culto: Culto, titulo?: string | null): string {
  return mensagemDoCulto(culto, { titulo }).replace(/\*([^*\n]+)\*/g, '$1').slice(0, 2000);
}
