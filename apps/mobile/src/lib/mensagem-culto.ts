import type { Culto, ServicoMusica } from '@mgb/contratos';

/*
 * Texto pronto para o grupo do WhatsApp do ministério: data, local, quem toca o quê
 * (agrupando as funções de cada pessoa) e o repertório com tom, versão e um link para ouvir. Sem React Native, para testar.
 */

const MARCA = { confirmado: '✅', pendente: '⏳', recusado: '❌' } as const;

/** Onde dá para ouvir, do que abre sem conta para o que pede. Cifra e outros sites ficam só no app. */
const PARA_OUVIR: ServicoMusica[] = ['youtube', 'youtube_music', 'spotify'];

export function dataDoCulto(iso: string, fuso = 'America/Sao_Paulo'): string {
  const d = new Date(iso);
  const dia = new Intl.DateTimeFormat('pt-BR', { timeZone: fuso, weekday: 'long', day: 'numeric', month: 'long' }).format(d);
  const hora = new Intl.DateTimeFormat('pt-BR', { timeZone: fuso, hour: '2-digit', minute: '2-digit' }).format(d);
  return `${dia.charAt(0).toUpperCase()}${dia.slice(1)}, ${hora}`;
}

export function mensagemDoCulto(culto: Culto, opcoes: { titulo?: string | null; link?: string | null } = {}): string {
  const linhas: string[] = [`*${opcoes.titulo ? `${opcoes.titulo} · ` : ''}${dataDoCulto(culto.data)}*`];
  if (culto.local) linhas.push(`📍 ${culto.local}`);

  const pessoas = new Map<string, { nome: string; funcoes: string[]; confirmacao: keyof typeof MARCA }>();
  for (const e of culto.escala) {
    if (e.confirmacao === 'recusado') continue;
    const chave = e.membroId ?? `convidado:${e.nome}`;
    const p = pessoas.get(chave) ?? { nome: e.nome, funcoes: [], confirmacao: e.confirmacao };
    p.funcoes.push(e.funcao);
    if (e.confirmacao === 'pendente') p.confirmacao = 'pendente';
    pessoas.set(chave, p);
  }
  if (pessoas.size) {
    linhas.push('', '*Escala*');
    for (const p of pessoas.values()) linhas.push(`${MARCA[p.confirmacao]} ${p.nome.split(' ')[0]}: ${p.funcoes.join(' e ')}`);
  }

  const musicas = [...culto.repertorio].sort((a, b) => a.ordem - b.ordem);
  if (musicas.length) {
    linhas.push('', '*Repertório*');
    musicas.forEach((m, i) => {
      const v = m.versao;
      const tom = m.tom ?? v?.tom;
      linhas.push(`${i + 1}. ${m.titulo}${tom ? ` (${tom})` : ''}${m.canta ? ` · ${m.canta.nome.split(' ')[0]} canta` : ''}`);
      if (!v) return;
      linhas.push(`    ${v.interprete && v.interprete !== v.nome ? `${v.nome} · ${v.interprete}` : v.nome}`);
      const ouvir = PARA_OUVIR.map((s) => v.links.find((l) => l.servico === s)).find((l) => !!l);
      if (ouvir) linhas.push(`    ▶ ${ouvir.url}`);
    });
  }
  if (opcoes.link) linhas.push('', `Detalhes, cifras e confirmação: ${opcoes.link}`);
  return linhas.join('\n');
}

export const linkWhatsappGrupo = (texto: string) => `https://wa.me/?text=${encodeURIComponent(texto)}`;
