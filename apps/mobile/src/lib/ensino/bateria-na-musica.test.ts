import { describe, expect, it } from 'vitest';
import { acordeNoRoteiro, compassoDoRoteiro, escreverLevada, escreverMusica, escreverPartes, golpesDaParte, jeitoDaParte, lerMusica, lerPartes, linkDaMusica, mudarTomDasPartes, novaParte, porAcordes, porParte, PARTES_COMUNS, partesDaMusica, sonsDoRoteiro, totalDeCompassos, viradaEscolhida } from './bateria-na-musica';
import { VIRADAS } from './viradas';

const verso = novaParte('Verso', 2), refrao = novaParte('Refrão', 4);
const pecas = (g: { tempo: number; peca: string }[], tempo: number) => g.filter((x) => Math.abs(x.tempo - tempo) < 0.01).map((x) => x.peca).sort();

describe('a levada de cada parte', () => {
  it('o nome já diz o quanto encher: estrofe calma, refrão cheio', () => {
    expect(['Verso 1', 'Estrofe', 'Ponte', 'Refrão', 'Coro final', 'Pré-refrão', 'Introdução', 'Solo'].map(jeitoDaParte)).toEqual(['calma', 'calma', 'calma', 'cheia', 'cheia', 'comum', 'comum', 'comum']);
  });
});

describe('a virada que leva à próxima', () => {
  it('crescendo ela é média, e a maior fica para o último refrão; na última parte não há virada', () => {
    const musica = [verso, refrao, verso, refrao];
    expect(viradaEscolhida(musica, 0, '4/4', 70)?.tamanho).toBe('media');
    expect(viradaEscolhida([novaParte('Introdução', 4), novaParte('Introdução', 4)], 0, '4/4', 70)?.tamanho).toBe('curta');
    expect(viradaEscolhida(musica, 2, '4/4', 70)?.tamanho).toBe('inteira');
    expect(viradaEscolhida([refrao, verso], 0, '4/4', 70)?.tamanho).toBe('curta');
    expect(viradaEscolhida([verso, refrao], 1, '4/4', 70)).toBeNull();
  });
  it('a pessoa pode pedir outro tamanho ou nenhuma', () => {
    expect(viradaEscolhida([{ ...verso, virada: 'curta' }, refrao], 0, '4/4', 70)?.tamanho).toBe('curta');
    expect(viradaEscolhida([{ ...verso, virada: 'sem' }, refrao], 0, '4/4', 70)).toBeNull();
  });
  it('sempre serve no andamento e no compasso, e soa: parar não é a sugestão', () => {
    for (const c of ['4/4', '3/4', '6/8'] as const) for (const bpm of [40, 65, 100, 160]) for (const virada of ['curta', 'media', 'inteira'] as const) {
      const v = viradaEscolhida([{ ...verso, virada }, refrao], 0, c, bpm);
      if (!v) { expect(VIRADAS.some((x) => x.compasso === c && x.tamanho === virada && x.golpes.length && x.bpmDe <= bpm && x.bpmAte >= bpm)).toBe(false); continue; }
      expect(v.golpes.length).toBeGreaterThan(0);
      expect([v.compasso, v.bpmDe <= bpm, v.bpmAte >= bpm]).toEqual([c, true, true]);
    }
  });
});

describe('o roteiro, compasso a compasso', () => {
  const partes = [verso, refrao];
  it('diz a parte, quanto falta e volta ao começo no fim', () => {
    expect(totalDeCompassos(partes)).toBe(6);
    expect(compassoDoRoteiro(partes, 0, '4/4', 70)).toMatchObject({ parte: 0, noCompasso: 0, faltam: 2, naVirada: false });
    expect(compassoDoRoteiro(partes, 1, '4/4', 70)).toMatchObject({ parte: 0, faltam: 1, naVirada: true });
    expect(compassoDoRoteiro(partes, 2, '4/4', 70)).toMatchObject({ parte: 1, noCompasso: 0, faltam: 4 });
    expect(compassoDoRoteiro(partes, 6, '4/4', 70)).toMatchObject({ parte: 0, noCompasso: 0 });
  });
  it('parte nova começa com o prato; o compasso seguinte volta à levada', () => {
    expect(pecas(compassoDoRoteiro([verso, verso], 2, '4/4', 70).golpes, 0)).toEqual(['bumbo', 'prato']);
    expect(pecas(compassoDoRoteiro([novaParte('Verso', 4)], 1, '4/4', 70).golpes, 0)).toEqual(['bumbo', 'chimbal']);
  });
  it('a virada curta deixa a levada andar até ela', () => {
    const c = compassoDoRoteiro([{ ...verso, jeito: 'comum', virada: 'curta' }, refrao], 1, '4/4', 70).golpes;
    expect([pecas(c, 1), pecas(c, 3), pecas(c, 3.5)]).toEqual([['caixa', 'chimbal'], ['caixa'], ['caixa']]);
  });
});

describe('som', () => {
  it('a pessoa na bateria ouve o baixo, os acordes e a marca do tempo, sem bumbo nem caixa', () => {
    const quais = (fora: 'bateria' | null) => new Set(sonsDoRoteiro([verso, refrao], 2, '4/4', 70, fora).map((s) => ('peca' in s ? s.peca : 'nota')));
    expect(quais(null)).toEqual(new Set(['nota', 'prato', 'bumbo', 'caixa']));
    expect(quais('bateria')).toEqual(new Set(['nota', 'chimbal']));
  });
  it('quem toca baixo ou faz os acordes tira só a sua parte, e a bateria segue o roteiro', () => {
    const sons = (fora: 'baixo' | 'acordes' | null) => sonsDoRoteiro([verso, refrao], 2, '4/4', 70, fora);
    const notas = (fora: 'baixo' | 'acordes' | null) => sons(fora).flatMap((s) => ('nota' in s ? [s.nota] : []));
    expect(Math.min(...notas('baixo'))).toBeGreaterThan(Math.min(...notas(null)));
    expect(Math.max(...notas('acordes'))).toBeLessThan(Math.max(...notas(null)));
    expect(sons('baixo').filter((s) => 'peca' in s)).toEqual(sons(null).filter((s) => 'peca' in s));
  });
});

describe('os acordes de cada parte', () => {
  const musica = [verso, refrao, { ...verso, acordes: ['Am', 'F'] }, verso, refrao];
  it('mudar um verso muda os iguais a ele, e deixa quieto o verso diferente', () => {
    expect(porAcordes(musica, 0, ['C', 'G']).map((p) => p.acordes.join(' '))).toEqual(['C G', 'G D Em C', 'Am F', 'C G', 'G D Em C']);
  });
  it('parte repetida entra como a última do mesmo nome; nome novo entra com a comum', () => {
    const outro = { ...refrao, compassos: 16, acordes: ['A', 'E'], virada: 'sem' as const };
    expect(porParte([verso, outro, verso], 2, 'Refrão')[3]).toEqual({ ...outro, virada: 'auto' });
    expect(porParte([verso, outro], 0, 'Ponte').map((p) => p.nome)).toEqual(['Verso', 'Ponte', 'Refrão']);
    expect(porParte([verso], 0, 'Final')[1]).toEqual(novaParte('Final', 4));
  });
  it('sobe a música toda junta, com a mesma escrita em todas as partes', () => {
    const partes = [{ ...verso, acordes: ['F', 'C'] }, { ...refrao, acordes: ['Am', 'G/B'] }];
    expect(mudarTomDasPartes(partes, -2).map((p) => p.acordes)).toEqual([['Eb', 'Bb'], ['Gm', 'F/A']]);
    expect(mudarTomDasPartes(mudarTomDasPartes(partes, 5), -5)).toEqual(partes);
    expect(mudarTomDasPartes([{ ...verso, acordes: ['F_C', 'Dm'] }], -2)[0]!.acordes).toEqual(['Eb_Bb', 'Cm']);
  });
  it('subir a partir de uma parte deixa as de antes como estavam', () => {
    const partes = [verso, refrao, refrao];
    expect(mudarTomDasPartes(partes, 2, 2).map((p) => p.acordes.join(' '))).toEqual(['G D Em C', 'G D Em C', 'A E F#m D']);
  });
});

describe('guardar e receber da música', () => {
  it('vai e volta pelo endereço, sem aceitar o que não entende', () => {
    expect(lerPartes(escreverPartes(PARTES_COMUNS))).toEqual(PARTES_COMUNS);
    expect(lerPartes('Verso~8~calma~auto~G D')).toEqual([{ nome: 'Verso', compassos: 8, jeito: 'calma', virada: 'auto', acordes: ['G', 'D'] }]);
    expect(lerPartes('Verso~999~nada~x~zz|~~~~|Refrão~4')).toEqual([{ ...novaParte('Verso', 32), jeito: 'calma' }, novaParte('Refrão', 4)]);
    const dividida = [{ ...verso, acordes: ['G_D/F#', 'Em'] }];
    expect(lerPartes(escreverPartes(dividida))).toEqual(dividida);
    expect(lerPartes('Verso~2~calma~auto~G_zz D')[0]!.acordes).toEqual(['D']);
    expect([lerPartes(''), lerPartes(undefined)]).toEqual([[], []]);
  });
  it('guarda também o andamento e o compasso, e não quebra com o que não entende', () => {
    const musica = { partes: [verso, refrao], bpm: 92, compasso: '6/8' as const };
    expect(lerMusica(escreverMusica(musica))).toEqual(musica);
    expect(lerMusica('{"partes":"Verso~2","bpm":"x","compasso":"9/8"}')).toEqual({ partes: [verso], bpm: 70, compasso: '4/4' });
    // Antes, só as partes ficavam guardadas.
    expect(lerMusica('Verso~2')).toEqual({ partes: [verso], bpm: 70, compasso: '4/4' });
    for (const nada of [null, '', '{}', '[1', 'null']) expect(lerMusica(nada)).toBeNull();
  });
  it('o link para a banda abre a mesma música', () => {
    const partes = [{ ...verso, acordes: ['F#m', 'E/G#'] }, refrao];
    const link = new URL(linkDaMusica('https://exemplo.test', { partes, bpm: 80, compasso: '3/4' }));
    expect(link.pathname).toBe('/musica-em-partes');
    expect(lerPartes(link.searchParams.get('partes')!)).toEqual(partes);
    expect([link.searchParams.get('bpm'), link.searchParams.get('compasso')]).toEqual(['80', '3/4']);
  });
  it('a música do culto traz as partes na ordem, com um acorde por compasso', () => {
    const base = { id: 'm', tipo: 'musica' as const, instrucao: '', bpm: 72, tempos: 32, golpes: [] };
    const partes = [{ nome: 'Verso (1 de 2)', tempo: 0, compassos: 4, acordes: ['G', 'D'] }, { nome: 'Refrão', tempo: 16, compassos: 4 }];
    expect(partesDaMusica({ ...base, compasso: '4/4', partes })).toEqual([{ ...novaParte('Verso', 4), acordes: ['G', 'G', 'D', 'D'] }, novaParte('Refrão', 4)]);
    // Dois acordes por compasso: nenhum fica de fora.
    expect(partesDaMusica({ ...base, compasso: '4/4', partes: [{ nome: 'Verso', tempo: 0, compassos: 2, acordes: ['G', 'D', 'Em', 'C'] }] })[0]!.acordes).toEqual(['G_D', 'Em_C']);
    // O 12/8 vira dois compassos de 6/8.
    expect(partesDaMusica({ ...base, compasso: '12/8', partes }).map((p) => p.compassos)).toEqual([8, 8]);
    expect(partesDaMusica({ ...base, compasso: '5/4', partes })).toEqual([]);
  });
});

describe('o acorde da vez na música em partes', () => {
  const partes = [porAcordes([novaParte('Verso', 2)], 0, ['G_D', 'Em'])[0]!, porAcordes([novaParte('Refrão', 1)], 0, ['C'])[0]!];
  it('muda no meio do compasso dividido e já diz o que vem', () => {
    expect(acordeNoRoteiro(partes, 0, 0, '4/4')).toEqual({ agora: 'G', depois: 'D' });
    expect(acordeNoRoteiro(partes, 0, 2.5, '4/4')).toEqual({ agora: 'D', depois: 'Em' });
  });
  it('passa de uma parte para a outra, e do fim para o começo', () => {
    expect(acordeNoRoteiro(partes, 1, 3, '4/4')).toEqual({ agora: 'Em', depois: 'C' });
    expect(acordeNoRoteiro(partes, 2, 0, '4/4')).toEqual({ agora: 'C', depois: 'G' });
  });
  it('acorde que dura mais de um compasso não vem depois dele mesmo, e um acorde só não tem depois', () => {
    const longa = porAcordes([novaParte('Verso', 3)], 0, ['G', 'G', 'Am']);
    expect(acordeNoRoteiro(longa, 0, 0, '4/4')).toEqual({ agora: 'G', depois: 'Am' });
    expect(acordeNoRoteiro(porAcordes([novaParte('Verso', 2)], 0, ['G']), 0, 0, '4/4')).toEqual({ agora: 'G', depois: null });
  });
});

describe('a levada que veio da gravação', () => {
  // Bumbo no 1, no "a" do 2 e no 3; caixa no 2 e no 4; chimbal em colcheias.
  const golpes = [...Array.from({ length: 8 }, (_, i) => ({ tempo: i / 2, peca: 'chimbal' as const })), ...[0, 1.75, 2].map((tempo) => ({ tempo, peca: 'bumbo' as const })), ...[1, 3].map((tempo) => ({ tempo, peca: 'caixa' as const }))];
  const parte = { ...novaParte('Verso', 4), levada: escreverLevada(golpes, 4) };
  const pecas = (gs: { tempo: number; peca?: string }[]) => gs.map((g) => `${g.tempo} ${g.peca}`).sort();
  it('toca no lugar da pronta, com o prato no 1 da parte e a virada no fim', () => {
    const partes = [parte, novaParte('Refrão', 4)];
    expect(pecas(compassoDoRoteiro(partes, 1, '4/4', 80).golpes)).toEqual(pecas(golpes));
    expect(compassoDoRoteiro(partes, 0, '4/4', 80).golpes.filter((g) => g.tempo === 0).map((g) => g.peca).sort()).toEqual(['bumbo', 'prato']);
    const fim = compassoDoRoteiro(partes, 3, '4/4', 80);
    expect(fim.naVirada).toBe(true);
    expect(pecas(fim.golpes)).toContain('1.75 bumbo');
  });
  it('vai e volta no endereço, e a que não serve é ignorada', () => {
    expect(lerPartes(escreverPartes([parte]))).toEqual([parte]);
    expect(lerPartes('Verso~4~comum~auto~G~zz')[0]).not.toHaveProperty('levada');
    expect(lerPartes('Verso~4~comum~auto~G~000000000000000f0')[0]).not.toHaveProperty('levada');
  });
  it('em outro compasso, volta a pronta', () => {
    expect(golpesDaParte(parte, '3/4')).toEqual(golpesDaParte(novaParte('Verso', 4), '3/4'));
  });
});
