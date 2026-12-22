import type { Culto } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { linkWhatsappGrupo, mensagemDoCulto, mensagemParaConversa } from './mensagem-culto';

const base = { membroId: null, usuarioId: null, avatar: null, convidado: false, contato: null, tom: null, indisponivel: false, troca: null, presente: null, passouDoLimite: false };
const culto: Culto = {
  id: '01a29a9f-0000-7000-8000-000000000001', data: '2026-12-27T22:00:00Z', local: 'Templo principal', tipo: 'culto', titulo: null, ministerioId: null,
  escala: [
    { ...base, id: '01a29a9f-0000-7000-8000-000000000002', membroId: '01a29a9f-0000-7000-8000-00000000000a', nome: 'Ana Souza', funcao: 'Voz', confirmacao: 'confirmado' },
    { ...base, id: '01a29a9f-0000-7000-8000-000000000003', membroId: '01a29a9f-0000-7000-8000-00000000000a', nome: 'Ana Souza', funcao: 'Violão', confirmacao: 'pendente' },
    { ...base, id: '01a29a9f-0000-7000-8000-000000000004', membroId: '01a29a9f-0000-7000-8000-00000000000b', nome: 'Bruno', funcao: 'Bateria', confirmacao: 'recusado' },
    { ...base, id: '01a29a9f-0000-7000-8000-000000000005', nome: 'Joana', convidado: true, funcao: 'Baixo', confirmacao: 'confirmado' },
  ],
  repertorio: [
    { musicaId: '01a29a9f-0000-7000-8000-000000000006', titulo: 'Segunda', tom: 'G', ordem: 2, versao: null, canta: { id: '01a29a9f-0000-7000-8000-00000000000a', nome: 'Ana Souza' } },
    { musicaId: '01a29a9f-0000-7000-8000-000000000007', titulo: 'Primeira', tom: null, ordem: 1, versao: null },
  ],
};

describe('mensagem do culto para o WhatsApp', () => {
  it('leva o horário de chegada e o recado logo abaixo do local', () => {
    const t = mensagemDoCulto({ ...culto, chegadaMin: 90, observacao: 'Roupa preta' }).split('\n');
    expect(t.slice(1, 4)).toEqual(['📍 Templo principal', '🕐 Chegar às 17:30 (1h30 antes)', '📝 Roupa preta']);
  });

  it('junta as funções de cada pessoa, tira quem recusou e põe o repertório em ordem', () => {
    const t = mensagemDoCulto(culto, { titulo: 'Louvor', link: 'https://app/culto/1' });
    expect(t.split('\n')).toEqual([
      '*Louvor · Domingo, 27 de dezembro, 19:00*',
      '📍 Templo principal',
      '',
      '*Escala*',
      '⏳ Ana: Voz e Violão',
      '✅ Joana: Baixo',
      '',
      '*Repertório*',
      '1. Primeira',
      '2. Segunda (G) · Ana canta',
      '',
      'Detalhes, cifras e confirmação: https://app/culto/1',
    ]);
  });
  it('leva o recado de cada música logo abaixo dela', () => {
    const t = mensagemDoCulto({ ...culto, repertorio: culto.repertorio.map((m) => (m.ordem === 1 ? { ...m, recado: 'Emenda na próxima' } : m)) }).split('\n');
    expect(t.slice(t.indexOf('*Repertório*') + 1, t.indexOf('*Repertório*') + 4)).toEqual(['1. Primeira', '    📝 Emenda na próxima', '2. Segunda (G) · Ana canta']);
  });
  it('diz a versão de cada música, usa o tom dela e leva um link para ouvir', () => {
    const versao = { id: '01a29a9f-0000-7000-8000-000000000008', nome: 'Ao vivo', interprete: 'Banda Exemplo', tom: 'D', bpm: null, compasso: null, duracaoSegundos: null, mapa: [], observacoes: null,
      links: [{ servico: 'cifraclub' as const, url: 'https://www.cifraclub.com.br/x' }, { servico: 'spotify' as const, url: 'https://open.spotify.com/track/1' }, { servico: 'youtube' as const, url: 'https://youtu.be/1' }] };
    const item = { musicaId: '01a29a9f-0000-7000-8000-000000000006', ordem: 1 };
    const t = mensagemDoCulto({ ...culto, repertorio: [
      { ...item, titulo: 'Uma', tom: null, versao }, { ...item, titulo: 'Outra', tom: 'E', ordem: 2, versao: { ...versao, interprete: 'Ao vivo', links: versao.links.slice(0, 1) } },
    ] });
    expect(t.split('\n').slice(-5)).toEqual(['1. Uma (D)', '    Ao vivo · Banda Exemplo', '    ▶ https://youtu.be/1', '2. Outra (E)', '    Ao vivo']);
  });
  it('gera o link do WhatsApp sem número (a pessoa escolhe o grupo)', () => {
    expect(linkWhatsappGrupo('Oi & tchau')).toBe('https://wa.me/?text=Oi%20%26%20tchau');
  });
  it('na conversa do ministério vai sem asteriscos e sem link', () => {
    const t = mensagemParaConversa(culto, 'Louvor');
    expect(t).not.toContain('*');
    expect(t.split('\n')[0]).toMatch(/^Louvor · Domingo/);
    expect(t).toContain('Escala');
    expect(t).not.toContain('http');
  });
});
