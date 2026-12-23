import type { Musica } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { aprendendo, bpmDosToques, BUSCAS, daIgrejaPrimeiro, duracaoDoMapa, duracaoTexto, fazTempo, filtrarMusicas, haQuanto, incompletas, lerBpm, lerDuracao, linkParaOuvir, mesmoNome, oQueFalta, pulsosDoCompasso, recadosDaSugestao, semCifra, sugeridas, tempoDoRepertorio, textoDaVez, textoSugestao, textoTempo, textoUso } from './dados';
import { comVersaoNova, levarAoRepertorio, pegarRecemCadastrada } from './recem-cadastrada';

const musica = (titulo: string, extra: Partial<Musica> = {}): Musica => ({
  id: titulo, titulo, autores: [], camada: 'igreja', tomOriginal: null, bpm: null, temas: [], origemDeclarada: 'teste', versoes: [], ...extra,
});

describe('dados da música', () => {
  it('a busca ignora acento e ordem, e olha o intérprete da versão', () => {
    const lista = [musica('Está feito', { versoes: [{
      id: 'v', nome: 'Ao vivo', interprete: 'Banda Tal', tom: null, bpm: null, compasso: null, duracaoSegundos: null,
      links: [], mapa: [], observacoes: null, principal: true, daIgreja: true }] }), musica('Outra', { temas: ['ceia'] })];
    expect(filtrarMusicas(lista, 'banda esta').map((m) => m.titulo)).toEqual(['Está feito']);
    expect(filtrarMusicas(lista, '', 'ceia').map((m) => m.titulo)).toEqual(['Outra']);
  });

  it('o que é da igreja vem antes do catálogo público, sem mudar a ordem de cada grupo', () => {
    const lista = [musica('A', { camada: 'comunidade' }), musica('B'), musica('C', { camada: 'nosso' }), musica('D')];
    expect(daIgrejaPrimeiro(lista).map((m) => m.titulo)).toEqual(['B', 'D', 'A', 'C']);
  });

  const agora = new Date(2026, 11, 21, 9);
  const dia = (n: number, hora = 19) => new Date(2026, 11, 21 + n, hora).toISOString();
  const uso = (extra: object) => ({ ultimaVez: null, ultimoTom: null, proximaVez: null, vezesRecentes: 0, ...extra });

  it('sem cifra: só as da igreja em uso, com a do próximo encontro na frente e a versão principal', () => {
    const v = (id: string, extra = {}) => ({ id, nome: id, interprete: null, tom: null, bpm: null, compasso: null, duracaoSegundos: null,
      links: [], mapa: [], observacoes: null, principal: false, daIgreja: true, ...extra });
    const lista = [
      musica('Depois', { versoes: [v('d')] }),
      musica('Domingo', { versoes: [v('x'), v('y', { principal: true })], uso: uso({ proximaVez: dia(6) }) }),
      musica('Já tem em outra versão', { versoes: [v('a', { principal: true }), v('b')] }),
      musica('Do catálogo', { camada: 'nosso', versoes: [v('c', { daIgreja: false })] }),
      musica('Parada', { situacao: 'guardada', versoes: [v('z')] }),
    ];
    expect(semCifra(lista, new Set(['b'])).map((x) => [x.musica.titulo, x.versao.id])).toEqual([['Domingo', 'y'], ['Depois', 'd']]);
  });

  it('conta a última vez por dia do calendário, não por 24 horas', () => {
    expect([0, -1, -5, -21, -90, -400].map((n) => haQuanto(dia(n), agora)))
      .toEqual(['hoje', 'ontem', 'há 5 dias', 'há 3 semanas', 'há 3 meses', 'há 1 ano']);
  });

  it('resume o uso da música e se cala quando ela nunca entrou em culto', () => {
    expect(textoUso(uso({ ultimaVez: dia(-21), ultimoTom: 'A', vezesRecentes: 4, proximaVez: dia(7) }), agora))
      .toBe('Tocada há 3 semanas em A · 4 vezes em 6 meses · marcada para 28/12');
    expect(textoUso(uso({ proximaVez: dia(7) }), agora)).toBe('Marcada para 28/12');
    expect(textoUso(uso({}), agora)).toBeNull();
    expect(textoUso(undefined, agora)).toBeNull();
  });

  it('faz tempo que não toca: da mais esquecida para a mais recente, sem as marcadas nem as nunca tocadas', () => {
    const lista = [
      musica('Recente', { uso: uso({ ultimaVez: dia(-44) }) }), musica('Dois meses', { uso: uso({ ultimaVez: dia(-60) }) }),
      musica('Um ano', { uso: uso({ ultimaVez: dia(-365) }) }), musica('Marcada', { uso: uso({ ultimaVez: dia(-90), proximaVez: dia(7) }) }),
      musica('Nunca', { uso: uso({}) }),
    ];
    expect(fazTempo(lista, agora).map((m) => m.titulo)).toEqual(['Um ano', 'Dois meses']);
  });

  it('aprendendo: a marcada para o culto mais próximo vem primeiro, com onde ouvir a versão principal', () => {
    const uso = (proximaVez: string | null) => ({ ultimaVez: null, ultimoTom: null, proximaVez, vezesRecentes: 0 });
    const lista = [musica('Sem data', { situacao: 'aprendendo', uso: uso(null) }), musica('Tocando'), musica('Dia 10', { situacao: 'aprendendo', uso: uso('2027-01-10T12:00:00Z') }), musica('Dia 3', { situacao: 'aprendendo', uso: uso('2027-01-03T12:00:00Z') })];
    expect(aprendendo(lista).map((m) => m.titulo)).toEqual(['Dia 3', 'Dia 10', 'Sem data']);
    const versao = (principal: boolean, ...links: { servico: 'cifraclub' | 'spotify' | 'youtube'; url: string }[]) => ({ principal, links }) as unknown as Musica['versoes'][number];
    const m = musica('X', { versoes: [versao(false, { servico: 'youtube', url: 'outra' }), versao(true, { servico: 'cifraclub', url: 'c' }, { servico: 'spotify', url: 's' })] });
    expect(linkParaOuvir(m)?.url).toBe('s');
    expect(linkParaOuvir(musica('Sem versão'))).toBeNull();
  });

  it('música guardada sai de "Faz tempo" e de "Falta completar"', () => {
    const antiga = musica('Antiga', { uso: { ultimaVez: '2026-01-01T12:00:00Z', ultimoTom: null, proximaVez: null, vezesRecentes: 0 } });
    const agora = new Date('2026-12-21T12:00:00Z');
    expect([fazTempo([antiga], agora).length, incompletas([antiga]).length]).toEqual([1, 1]);
    expect([fazTempo([{ ...antiga, situacao: 'guardada' }], agora).length, incompletas([{ ...antiga, situacao: 'guardada' }]).length]).toEqual([0, 0]);
  });

  it('sugeridas: a mais pedida primeiro, com os nomes resumidos', () => {
    const s = (...nomes: string[]) => ({ minha: false, por: nomes.map((nome) => ({ nome, recado: null })) });
    const lista = [musica('Uma', { sugestao: s('Ana Souza') }), musica('Nenhuma', { sugestao: null }), musica('Quatro', { sugestao: s('Ana', 'Beto', 'Caio', 'Duda') })];
    expect(sugeridas(lista).map((m) => textoSugestao(m.sugestao))).toEqual(['Sugerida por Ana, Beto e mais 2', 'Sugerida por Ana']);
    expect(textoSugestao(s('Ana', 'Beto'))).toBe('Sugerida por Ana e Beto');
    expect(textoSugestao(null)).toBeNull();
  });

  it('falta completar: só as da igreja, com as dos próximos cultos na frente', () => {
    const v = (extra: Partial<Musica['versoes'][number]> = {}): Musica['versoes'] => [{
      id: 'v', nome: 'Ao vivo', interprete: null, tom: null, bpm: 60, compasso: '4/4', duracaoSegundos: null, links: [], mapa: [], observacoes: null, principal: true, daIgreja: true, ...extra }];
    const uso = (vezesRecentes: number, proximaVez: string | null = null) => ({ ultimaVez: null, ultimoTom: null, proximaVez, vezesRecentes });
    const lista = [
      musica('Pública', { camada: 'nosso' }),
      musica('Só nome', { uso: uso(0) }),
      musica('Muito tocada', { tomOriginal: 'G', versoes: v(), uso: uso(5) }),
      musica('No domingo', { versoes: v({ duracaoSegundos: 200 }), uso: uso(1, dia(3)) }),
      musica('Pronta', { versoes: v({ tom: 'D', duracaoSegundos: 200 }) }),
      musica('Pronta pelo mapa', { versoes: v({ tom: 'D', mapa: [{ parte: 'Verso', vezes: 1, compassos: 8 }] }) }),
    ];
    expect(incompletas(lista).map((m) => [m.titulo, oQueFalta(m)])).toEqual([
      ['No domingo', 'Falta indicar o tom'], ['Muito tocada', 'Falta indicar a duração'], ['Só nome', 'Falta indicar o tom e a duração'],
    ]);
  });

  it('soma o tempo do repertório: duração, conta pelo mapa e aviso das que não têm', () => {
    const v = (duracaoSegundos: number | null, compassos?: number) =>
      ({ duracaoSegundos, bpm: 60, compasso: '4/4', mapa: compassos ? [{ parte: 'Verso', vezes: 2, compassos }] : [] });
    expect(tempoDoRepertorio([v(300), v(null, 15), v(null), null])).toEqual({ segundos: 420, semTempo: 2 });
    expect(textoTempo({ segundos: 420, semTempo: 2 })).toBe('Cerca de 7 min de música, sem contar 2 que não têm duração');
    expect(textoTempo({ segundos: 3900, semTempo: 0 })).toBe('Cerca de 1h05 de música');
    expect(textoTempo({ segundos: 0, semTempo: 3 })).toBeNull();
  });

  it('agrupa músicas com o mesmo nome só quando a igreja tem uma delas', () => {
    const m = (id: string, titulo: string, camada: 'igreja' | 'nosso' = 'igreja', vezesRecentes = 0) =>
      ({ id, titulo, camada, versoes: [], uso: { ultimaVez: null, ultimoTom: null, proximaVez: null, vezesRecentes } }) as unknown as Musica;
    const grupos = mesmoNome([m('a', 'Canção Nova'), m('b', 'cancao nova! (Ao Vivo)', 'igreja', 3), m('c', 'Outra'),
      m('d', 'Pública', 'nosso'), m('e', 'Publica', 'nosso'), m('f', '(Santo)'), m('g', 'Santo')]);
    expect(grupos.map((g) => g.map((x) => x.id))).toEqual([['b', 'a']]);
  });

  it('a música recém-cadastrada é entregue uma vez só, e só para a igreja certa', () => {
    levarAoRepertorio('i1', musica('Nova'));
    expect(pegarRecemCadastrada('i1')?.titulo).toBe('Nova');
    expect(pegarRecemCadastrada('i1')).toBeNull();
    levarAoRepertorio('i1', musica('Nova'));
    expect(pegarRecemCadastrada('i2')).toBeNull();
  });

  it('a versão guardada agora vai para o repertório no lugar da principal', () => {
    const versao = (id: string, principal: boolean) => ({ id, principal }) as Musica['versoes'][number];
    const antes = musica('Nova', { versoes: [versao('a', true)] });
    const depois = { ...antes, versoes: [versao('a', true), versao('b', false)] };
    expect(comVersaoNova(antes, depois).versoes).toEqual([versao('a', false), versao('b', true)]);
    expect(comVersaoNova(depois, depois)).toBe(depois);
  });

  it('duração e BPM: vazio é nulo, errado é undefined', () => {
    expect(lerDuracao('5:12')).toBe(312);
    expect(duracaoTexto(312)).toBe('5:12');
    expect(lerDuracao('')).toBeNull();
    expect(lerDuracao('5:77')).toBeUndefined();
    expect(lerBpm('72')).toBe(72);
    expect(lerBpm(' ')).toBeNull();
    expect(lerBpm('9')).toBeUndefined();
  });

  it('mede o andamento pelos toques', () => {
    expect(bpmDosToques([0, 500])).toBeNull();
    expect(bpmDosToques([0, 500, 1000, 1500])).toBe(120);
  });

  it('a busca nos serviços protege o texto digitado', () => {
    for (const b of BUSCAS) expect(new URL(b.endereco('a & b/ç?')).protocol).toBe('https:');
    expect(BUSCAS[0]!.endereco('a & b')).toBe('https://www.cifraclub.com.br/?q=a%20%26%20b');
  });

  it('conta os pulsos do compasso', () => {
    expect([null, '3/4', '6/8', '12/8', '7/8'].map(pulsosDoCompasso)).toEqual([4, 3, 2, 4, 7]);
  });

  it('duração pelo mapa, para conferir com a gravação', () => {
    const mapa = [{ parte: 'Verso', vezes: 1, compassos: 8 }, { parte: 'Refrão', vezes: 2, compassos: 8 }];
    expect(duracaoDoMapa(mapa, 60, '4/4')).toBe(96);
    expect(duracaoDoMapa(mapa, 60, '6/8')).toBe(48);
    expect(duracaoDoMapa([...mapa, { parte: 'Ponte', vezes: 1 }], 60, '4/4')).toBeNull();
    expect(duracaoDoMapa(mapa, null, '4/4')).toBeNull();
    expect(duracaoDoMapa([], 60, '4/4')).toBeNull();
  });
});

it('mostra até dois recados de quem sugeriu', () => {
  const por = [{ nome: 'Ana Souza', recado: 'para a ceia' }, { nome: 'Beto', recado: null }, { nome: 'Caio', recado: 'no tom de G' }, { nome: 'Duda', recado: 'oi' }];
  expect(recadosDaSugestao({ por, minha: false })).toEqual(['Ana: “para a ceia”', 'Caio: “no tom de G”']);
  expect(recadosDaSugestao(null)).toEqual([]);
});

it('conta como foi cada vez que a música entrou num culto', () => {
  const agora = new Date(2026, 11, 22);
  const vez = { cultoId: 'c', data: new Date(2026, 11, 13, 19).toISOString(), titulo: null, tom: 'G', versao: 'Ao vivo', canta: 'Ana' };
  expect(textoDaVez(vez, agora)).toEqual({ quando: '13/12/2026', como: 'Tom G · Ao vivo · Ana cantou' });
  expect(textoDaVez({ ...vez, data: new Date(2026, 11, 25, 19).toISOString(), titulo: 'Natal', tom: null, versao: null }, agora)).toEqual({ quando: '25/12/2026 · Natal (marcada)', como: 'Ana vai cantar' });
});
