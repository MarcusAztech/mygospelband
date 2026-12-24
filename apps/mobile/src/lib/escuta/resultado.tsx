import { tr } from '@/lib/idioma';
import { transporAcorde } from '@mgb/contratos';
import type { Analise, Instrumento, Parte } from '@mgb/escuta';
import { memo, useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Botao, Campo } from '../campos';
import { Cartao, Texto } from '../componentes';
import { AcordeAndando, useOndeVer } from '../ensino/acorde-andando';
import type { CorrecaoDeNotas } from '../ensino/corrigir-notas';
import { lerSequencia } from '../ensino/sequencia';
import { minutos } from '../ensino/solo-no-instrumento';
import { type NaGravacao, SoloNoInstrumento } from '../ensino/ver-solo';
import { Acao, Aviso, Fila, Redondo, Rotulo } from '../musicas/campos-musica';
import { moverTom } from '../musicas/ajustar-lista';
import { Pilulas } from '../pilulas';
import { cores, espaco, fontes, raio } from '../tema';
import { semitons } from '../tom';
import { type Acerto, acertar, desfazer, iguaisA, temAcerto } from './acertos';
import { acordesDeAgora, capoDaEscuta, comCapo, instrumentosDaMusica, linhasDaParte, NA_FRASE, NOME_DO_INSTRUMENTO, nomeNaMusica, NOMES_DE_PARTE, quemTocaNaParte, type Trecho, trechoDosCompassos, trechoEm, VELOCIDADES } from './contas';
import { temposDaMusica } from './mistura';
import { desfazerNotas, type Linha, mudarNota, type NotaMudada, temNotaMudada } from './notas-corrigidas';
import type { Faixas } from './ouvinte';
import { MAIS_SEMITONS, noTom } from './outro-tom';
import { dizerDegrau, useEstudo } from './usar-estudo';
import { type Som, useAjustado, useSom } from './usar-som';
import { useTocador } from './usar-tocador';

const porCento = (v: number) => `${Math.round(v * 100)}%`;

function dizerTom(subir: number, tom: string | null): string {
  if (!subir) return tom ? tr('No tom da gravação, {0}', tom) : tr('No tom da gravação');
  const quanto = `${Math.abs(subir)} ${Math.abs(subir) === 1 ? 'semitom' : 'semitons'} ${subir > 0 ? 'acima' : 'abaixo'}`;
  return tom ? tr('Em {0}, {1} da gravação', moverTom(tom, subir), quanto) : tr('{0} da gravação', quanto);
}

/** O que o app entendeu da gravação: tom, acordes na hora, partes e solos. Tudo aqui é palpite para a pessoa conferir. */
export function Resultado({ analise: ouvida, acertos, aoAcertar, mudadas, aoMudarNotas, gravacao, faixas, subir, aoSubir, tomDaIgreja, refazendo, aoRefazer, aoRenomear, aoDividir, aoJuntar }: {
  /** Já com as correções da pessoa. */
  analise: Analise; acertos: Acerto[]; aoAcertar: (acertos: Acerto[]) => void; mudadas: NotaMudada[]; aoMudarNotas: (notas: NotaMudada[]) => void; gravacao: Blob; faixas: Faixas | null;
  /** Semitons acima ou abaixo da gravação. */
  subir: number; aoSubir: (semitons: number) => void;
  /** O do cadastro da versão, quando há. */
  tomDaIgreja: string | null;
  refazendo: boolean; aoRefazer: (p: { bpm: number; compasso: number; desloca?: number }) => void;
  aoRenomear: (qual: number, nome: string) => void;
  /** Outra parte começa neste compasso. */
  aoDividir: (qual: number, compasso: number) => void;
  /** Com a de antes. */
  aoJuntar: (qual: number) => void;
}) {
  const [som, setSom] = useState<Som>('tudo');
  const daMusica = useMemo(() => instrumentosDaMusica(ouvida.partes), [ouvida.partes]);
  const { blob, preparando, falhou } = useSom(gravacao, faixas, som);
  const [clique, setClique] = useState(false);
  const batidas = useMemo(() => (clique ? temposDaMusica(ouvida.compassos, ouvida.tempos) : null), [clique, ouvida.compassos, ouvida.tempos]);
  const noOutro = useAjustado(blob, gravacao, subir, batidas);
  const a = useMemo(() => noTom(ouvida, noOutro.semitons), [ouvida, noOutro.semitons]);
  const tocador = useTocador(noOutro.blob, noOutro.razao);
  const ateAIgreja = semitons(ouvida.tom, tomDaIgreja);
  const [onde] = useOndeVer();
  const capo = useMemo(() => capoDaEscuta(a), [a]);
  const [querCapo, setQuerCapo] = useState(false);
  const preso = onde === 'violao' && querCapo ? capo : null;
  /** O que a mão faz. Nos solos e nas melodias valem as notas que soam. */
  const naMao = useMemo(() => (preso ? comCapo(a, preso) : a), [a, preso]);
  const { agora, depois } = acordesDeAgora(naMao, tocador.agora);
  const qual = trechoEm(a.partes, tocador.agora);
  // Antes do primeiro compasso, a parte da vez já é a primeira.
  const daVez = a.partes[Math.max(0, qual)];
  const compasso = trechoEm(a.compassos, tocador.agora);
  const nomeDaNota = useMemo(() => nomeNaMusica(a), [a]);
  const comNome = useMemo(() => a.acordes.flatMap(({ nome, em }) => (nome ? [{ nome, em }] : [])), [a.acordes]);
  const { ir, repetir, volta } = tocador;
  const { degrau, estudar: comecarDevagar, largar } = useEstudo(tocador);
  /** Escolhendo o pedaço a repetir: nada, esperando o primeiro compasso ou com ele escolhido. */
  const [pedaco, setPedaco] = useState<null | 'primeiro' | number>(null);
  const { compassos } = a;
  const tocarDe = useCallback((n: number) => {
    if (pedaco === 'primeiro') { setPedaco(n); return; }
    if (pedaco === null) { ir(compassos[n]!.em); return; }
    const t = trechoDosCompassos(compassos, pedaco, n);
    setPedaco(null);
    largar();
    ir(t.de);
    repetir(t);
  }, [pedaco, compassos, ir, repetir, largar]);
  /** A pessoa escreve o acorde como está vendo, no tom e no capotraste da tela. Guardado, ele fica no tom da gravação. */
  const deVolta = (preso?.casa ?? 0) - noOutro.semitons;
  const corrigir = useCallback((quais: number[], nomes: string[] | null) => aoAcertar(nomes
    ? acertar(acertos, ouvida.compassos, ouvida.tempos, quais, nomes.map((n) => (deVolta ? transporAcorde(n, deVolta, ouvida.tom) : n)))
    : quais.reduce((l, n) => desfazer(l, ouvida.compassos[n]!), acertos)), [aoAcertar, acertos, ouvida, deVolta]);
  const estudar = useCallback((de: number, ate: number) => { setPedaco(null); comecarDevagar(de, ate); }, [comecarDevagar]);
  const pararDeRepetir = useCallback(() => repetir(null), [repetir]);
  const { velocidade, parar } = tocador;
  const naGravacao = useMemo<NaGravacao>(() => ({ ouvir: ir, estudar, volta, velocidade, parar: () => { pararDeRepetir(); parar(); } }), [ir, estudar, volta, velocidade, pararDeRepetir, parar]);
  return (
    <>
      <Cartao titulo={tr('O que o app ouviu')}>
        <Text style={estilos.resumo}>{[ouvida.tom && tr('Tom {0}', ouvida.tom), `${Math.round(a.bpm)} BPM`, `${a.tempos}/4`].filter(Boolean).join(' · ')}</Text>
        {refazendo ? <View accessibilityLiveRegion="polite"><Texto forte>{tr('Refazendo os compassos…')}</Texto></View> : (
          <>
            <Texto suave>{tr('Bateu o pé e não é esse andamento? O app às vezes conta em dobro ou pela metade.')}</Texto>
            <Fila>
              {a.bpm * 2 <= 240 && <Acao titulo={tr('Contar {0} BPM', Math.round(a.bpm * 2))} aoTocar={() => aoRefazer({ bpm: a.bpm * 2, compasso: a.tempos })} />}
              {a.bpm / 2 >= 35 && <Acao titulo={tr('Contar {0} BPM', Math.round(a.bpm / 2))} aoTocar={() => aoRefazer({ bpm: a.bpm / 2, compasso: a.tempos })} />}
              <Acao titulo={a.tempos === 3 ? tr('É em 4/4') : tr('É em 3/4')} aoTocar={() => aoRefazer({ bpm: a.bpm, compasso: a.tempos === 3 ? 4 : 3 })} />
            </Fila>
            {a.compassos.length > 0 && (
              <>
                <Texto suave>{tr('O 1 cai no lugar errado? Toque com o clique, em que o 1 é o mais agudo, e empurre.')}</Texto>
                <Fila>
                  <Acao titulo={tr('O 1 é um tempo antes')} aoTocar={() => aoRefazer({ bpm: a.bpm, compasso: a.tempos, desloca: (a.desloca ?? 0) - 1 })} />
                  <Acao titulo={tr('O 1 é um tempo depois')} aoTocar={() => aoRefazer({ bpm: a.bpm, compasso: a.tempos, desloca: (a.desloca ?? 0) + 1 })} />
                </Fila>
              </>
            )}
          </>
        )}
        <View style={estilos.visor} aria-hidden>
          <Text style={estilos.parte}>{a.partes[qual]?.nome ?? ' '}</Text>
          <Text style={estilos.acorde}>{agora || '–'}</Text>
          <Text style={estilos.depois}>{depois ? tr('Depois: {0}', depois) : ' '}</Text>
        </View>
        {!!(agora || depois) && <AcordeAndando acorde={agora || depois} tocando={tocador.tocando} casa={preso?.casa} />}
        {onde === 'violao' && capo && !tocador.tocando && (
          <>
            <Pilulas valor={querCapo ? 'com' : 'sem'} aoEscolher={(v) => setQuerCapo(v === 'com')} opcoes={[{ valor: 'sem', rotulo: tr('Sem capotraste') }, { valor: 'com', rotulo: tr('Capotraste na casa {0}', capo.casa) }]} />
            <Texto suave>{preso ? tr('Os acordes aqui são os que a mão faz, em {0}. Junto com a gravação, soam em {1}.', preso.tom, a.tom) : tr('Fica mais fácil com capotraste na casa {0}: {1}.', capo.casa, capo.semPestana ? tr('sem pestana') : tr('com menos pestana'))}</Texto>
          </>
        )}
        {faixas && (
          <>
            <Rotulo>{tr('O que ouvir')}</Rotulo>
            <Pilulas<Som> valor={som} aoEscolher={setSom} opcoes={[{ valor: 'tudo', rotulo: tr('A música') }, ...daMusica.map((k) => ({ valor: `so-${k}` as Som, rotulo: NOME_DO_INSTRUMENTO[k] }))]} />
            {daMusica.length > 1 && (
              <>
                <Rotulo>{tr('Tirar um, para você fazer a parte dele')}</Rotulo>
                <Pilulas<Som> valor={som} aoEscolher={(s) => setSom(s === som ? 'tudo' : s)} opcoes={daMusica.map((k) => ({ valor: `sem-${k}` as Som, rotulo: tr('Sem {0}', NA_FRASE[k]) }))} />
              </>
            )}
            {preparando && <Texto suave>{tr('Tirando o instrumento da música…')}</Texto>}
            {falhou && <Aviso>{tr('Não consegui tirar o instrumento. Faltou memória neste aparelho.')}</Aviso>}
          </>
        )}
        <Botao titulo={tocador.tocando ? tr('Parar') : tr('Tocar e acompanhar')} onPress={tocador.alternar} />
        <View style={estilos.tom}>
          <View style={{ flex: 1 }}><Texto>{dizerTom(subir, ouvida.tom)}</Texto></View>
          <Redondo rotulo={tr('Meio tom abaixo')} texto="−" aoTocar={() => aoSubir(Math.max(-MAIS_SEMITONS, subir - 1))} />
          <Redondo rotulo={tr('Meio tom acima')} texto="+" aoTocar={() => aoSubir(Math.min(MAIS_SEMITONS, subir + 1))} />
        </View>
        {(subir !== 0 || !!ateAIgreja) && (
          <Fila>
            {!!ateAIgreja && ateAIgreja !== subir && <Acao titulo={tr('No tom do cadastro: {0}', tomDaIgreja)} aoTocar={() => aoSubir(ateAIgreja)} />}
            {subir !== 0 && <Acao titulo={tr('No tom da gravação')} aoTocar={() => aoSubir(0)} />}
          </Fila>
        )}
        {noOutro.preparando && <Texto suave>{tr('Preparando a gravação…')}</Texto>}
        {noOutro.falhou && <Aviso>{tr('Não consegui preparar a gravação assim neste aparelho. Ela toca como foi gravada.')}</Aviso>}
        {ouvida.compassos.length > 0 && (
          <>
            <Rotulo>{tr('Clique')}</Rotulo>
            <Pilulas valor={clique ? 'com' : 'sem'} aoEscolher={(v) => setClique(v === 'com')} opcoes={[{ valor: 'sem', rotulo: tr('Sem clique') }, { valor: 'com', rotulo: tr('Com clique') }]} />
            {clique && <Texto suave>{tr('O clique segue os tempos que o app ouviu. Se não bater com a música, acerte o andamento lá em cima ou desligue.')}</Texto>}
          </>
        )}
        <Rotulo>{tr('Velocidade')}</Rotulo>
        <Pilulas valor={String(tocador.velocidade)} aoEscolher={(v) => { largar(); tocador.setVelocidade(Number(v)); }} opcoes={VELOCIDADES.map((v) => ({ valor: String(v), rotulo: v === 1 ? tr('Normal') : porCento(v) }))} />
        {tocador.volta ? (
          <>
            <Texto>{tr('Repetindo de {0} a {1}.', minutos(tocador.volta.de), minutos(tocador.volta.ate))}</Texto>
            {degrau && <Texto suave>{dizerDegrau(degrau)}</Texto>}
            <Fila>
              {!degrau && <Acao titulo={tr('Estudar devagar')} rotulo={tr('Estudar este pedaço devagar. Começa a 50% e sobe a cada duas voltas')} aoTocar={() => estudar(volta!.de, volta!.ate)} />}
              <Acao titulo={tr('Parar de repetir')} aoTocar={pararDeRepetir} />
            </Fila>
          </>
        ) : daVez && (
          <Fila>
            <Acao titulo={tr('Repetir {0}', daVez.nome)} rotulo={tr('Repetir {0}, de {1} a {2}', daVez.nome, minutos(daVez.em), minutos(daVez.ate))} aoTocar={() => { setPedaco(null); largar(); repetir({ de: daVez.em, ate: daVez.ate }); }} />
            <Acao titulo={tr('Estudar {0} devagar', daVez.nome)} rotulo={tr('Estudar {0} devagar, de {1} a {2}. Começa a 50% e sobe a cada duas voltas', daVez.nome, minutos(daVez.em), minutos(daVez.ate))} aoTocar={() => estudar(daVez.em, daVez.ate)} />
            {pedaco === null
              ? <Acao titulo={tr('Repetir só alguns compassos')} aoTocar={() => setPedaco('primeiro')} />
              : <Acao titulo={tr('Deixar para lá')} aoTocar={() => setPedaco(null)} />}
          </Fila>
        )}
        {pedaco !== null && <View accessibilityLiveRegion="polite"><Texto forte>{pedaco === 'primeiro' ? tr('Toque no primeiro compasso do pedaço, aqui embaixo.') : tr('Começa no compasso {0}. Agora toque no último.', pedaco + 1)}</Texto></View>}
        <Texto suave>{tr('{0} de {1}.{2}', minutos(tocador.agora), minutos(a.duracao), pedaco === null ? tr(' Toque num compasso abaixo para ir até ele.') : '')}</Texto>
        {tocador.erro && <Aviso>{tr('Não consegui tocar esta gravação.')}</Aviso>}
      </Cartao>

      {a.partes.length === 0 && <Cartao><Texto>{tr('Não achei um andamento firme nesta gravação, então não deu para separar em compassos e partes.')}</Texto></Cartao>}
      {a.partes.map((p, i) => (
        <CartaoParte key={p.compasso} a={a} compassos={naMao.compassos} acordes={comNome} p={p} i={i} daMusica={daMusica} compasso={i === qual ? compasso : -1} marcado={typeof pedaco === 'number' ? pedaco : null} volta={volta} escolhendo={pedaco !== null} tocarDe={tocarDe} naGravacao={naGravacao} acertos={acertos} aoCorrigir={corrigir} mudadas={mudadas} aoMudarNotas={aoMudarNotas} antes={a.partes[i - 1]?.nome ?? null} aoRenomear={aoRenomear} aoDividir={aoDividir} aoJuntar={aoJuntar} />
      ))}

      {a.solos === null ? null : a.solos.length === 0
        ? <Cartao titulo={tr('Solos')}><Texto>{tr('Não achei solo nesta gravação.')}</Texto></Cartao>
        : a.solos.map((s) => (
          <SoloNoInstrumento key={s.em} notas={s.notas} acordes={comNome} nome={nomeDaNota} titulo={tr('Solo de {0} a {1}', minutos(s.em), minutos(s.ate))} gravacao={naGravacao} correcao={correcaoDe('solo', s, mudadas, aoMudarNotas)} />
        ))}
    </>
  );
}

/** As correções das notas de um solo, ou do que uma parte tem de voz ou de baixo. */
const correcaoDe = (quem: Linha, { em, ate }: { em: number; ate: number }, mudadas: NotaMudada[], aoMudar: (notas: NotaMudada[]) => void): CorrecaoDeNotas => ({
  mudar: (hora, semitons) => aoMudar(mudarNota(mudadas, quem, hora, semitons)),
  desfazer: temNotaMudada(mudadas, quem, em, ate) ? () => aoMudar(desfazerNotas(mudadas, quem, em, ate)) : null,
});

/** Mais que isso num compasso não dá para ler nem tocar junto. */
const MAIS_NO_COMPASSO = 4;

const LINHA = {
  voz: { curta: 'a melodia', titulo: tr('A melodia cantada'), aviso: tr('Na voz o app erra mais: vibrato e coro confundem, e sílabas coladas na mesma nota saem como uma só.') },
  baixo: { curta: 'o baixo', titulo: tr('A linha do baixo'), aviso: tr('No baixo o app erra mais: conta como nota nova a que ainda estava soando.') },
};

/** Só redesenha a parte que está tocando: música comprida tem mais de cem compassos. */
const CartaoParte = memo(function CartaoParte({ a, compassos, acordes, p, i, daMusica, compasso, marcado, volta, escolhendo, tocarDe, naGravacao, acertos, aoCorrigir, mudadas, aoMudarNotas, antes, aoRenomear, aoDividir, aoJuntar }: {
  a: Analise; compassos: Analise['compassos']; acordes: { nome: string; em: number }[]; p: Parte; i: number; daMusica: Instrumento[]; compasso: number; marcado: number | null; volta: Trecho | null; escolhendo: boolean; tocarDe: (compasso: number) => void; naGravacao: NaGravacao; acertos: Acerto[]; /** Sem nomes, volta ao que o app ouviu. */ aoCorrigir: (quais: number[], nomes: string[] | null) => void; mudadas: NotaMudada[]; aoMudarNotas: (notas: NotaMudada[]) => void; /** O nome da parte anterior. */ antes: string | null; aoRenomear: (qual: number, nome: string) => void; aoDividir: (qual: number, compasso: number) => void; aoJuntar: (qual: number) => void;
}) {
  /** Corrigindo um acorde: nada, esperando o compasso ou com ele escolhido. */
  const [corrigindo, setCorrigindo] = useState<null | 'escolher' | number>(null);
  const [mudando, setMudando] = useState(false);
  const [dividindo, setDividindo] = useState(false);
  const [outro, setOutro] = useState('');
  const [vendo, setVendo] = useState<'voz' | 'baixo' | null>(null);
  const linhas = useMemo(() => {
    const naParte = (quem: 'voz' | 'baixo') => (daMusica.includes(quem) ? a[quem]?.filter((n) => n.em >= p.em - 0.05 && n.em < p.ate - 0.05) ?? [] : []);
    return { voz: naParte('voz'), baixo: naParte('baixo') };
  }, [a, daMusica, p.em, p.ate]);
  const quem = quemTocaNaParte(p, daMusica);
  const dar = (nome: string) => { if (nome.trim()) aoRenomear(i, nome.trim()); setMudando(false); setOutro(''); };
  return (
    <Cartao titulo={p.nome}>
      <Texto suave>{[tr('{0} a {1}', minutos(p.em), minutos(p.ate)), p.compassos === 1 ? tr('1 compasso') : tr('{0} compassos', p.compassos), quem].filter(Boolean).join(' · ')}</Texto>
      <View style={{ gap: espaco.pp }}>
        {linhasDaParte({ compassos }, p).map((linha, l) => (
          <View key={l} style={estilos.linha}>
            {linha.map((c, j) => {
              const n = p.compasso + l * 4 + j;
              const ativo = n === compasso;
              const dentro = n === marcado || n === corrigindo || (!!volta && c.em >= volta.de - 0.01 && c.ate <= volta.ate + 0.01);
              return (
                <Pressable key={n} accessibilityRole="button" accessibilityLabel={tr('Compasso {0}, {1}. {2}{3}{4}', n + 1, c.texto === '%' ? tr('sem acorde') : c.texto, temAcerto(acertos, c) ? tr('Corrigido por você. ') : '', corrigindo !== null ? tr('Corrigir este') : dividindo ? tr('Começar outra parte aqui') : escolhendo ? tr('Escolher este') : tr('Tocar daqui'), dentro ? tr(', no pedaço que repete') : '')} onPress={() => { if (corrigindo !== null) setCorrigindo(n); else if (!dividindo) tocarDe(n); else if (n > p.compasso) { aoDividir(i, n); setDividindo(false); } }}
                  style={[estilos.compasso, dentro && { borderColor: cores.primaria }, ativo && { backgroundColor: cores.primaria }]}>
                  <Text style={[estilos.cifra, ativo && { color: cores.sobrePrimaria }]}>{c.texto}{temAcerto(acertos, c) ? '*' : ''}</Text>
                </Pressable>
              );
            })}
            {Array.from({ length: 4 - linha.length }, (_, j) => <View key={`v${j}`} style={{ flex: 1 }} />)}
          </View>
        ))}
      </View>
      {compassos.slice(p.compasso, p.compasso + p.compassos).some((c) => temAcerto(acertos, c)) && <Texto suave>{tr('* Acorde corrigido por você.')}</Texto>}
      {corrigindo !== null ? (
        <CorrigirAcorde key={corrigindo} compassos={compassos} qual={corrigindo === 'escolher' ? null : corrigindo} corrigido={typeof corrigindo === 'number' && temAcerto(acertos, compassos[corrigindo]!)}
          aoOuvir={(n) => naGravacao.ouvir(compassos[n]!.em, compassos[n]!.ate)} aoCorrigir={(quais, nomes) => { aoCorrigir(quais, nomes); setCorrigindo(null); }} aoFechar={() => setCorrigindo(null)} />
      ) : dividindo ? (
        <>
          <View accessibilityLiveRegion="polite"><Texto forte>{tr('Toque no compasso em que começa a outra parte.')}</Texto></View>
          <Fila><Acao titulo={tr('Deixar como está')} aoTocar={() => setDividindo(false)} /></Fila>
        </>
      ) : mudando ? (
        <>
          <Pilulas valor={p.nome} aoEscolher={dar} opcoes={NOMES_DE_PARTE.map((n) => ({ valor: n as string, rotulo: n }))} />
          <Campo accessibilityLabel={tr('Outro nome para a parte')} placeholder={tr('Outro nome')} value={outro} onChangeText={setOutro} maxLength={30} onSubmitEditing={() => dar(outro)} />
          <Fila>
            {outro.trim() !== '' && <Acao titulo={tr('Usar este nome')} aoTocar={() => dar(outro)} />}
            {p.compassos > 1 && <Acao titulo={tr('Dividir em duas')} rotulo={tr('Dividir {0} em duas', p.nome)} aoTocar={() => { setMudando(false); setDividindo(true); }} />}
            {antes !== null && <Acao titulo={tr('Juntar com a de antes')} rotulo={tr('Juntar com a de antes, {0}', antes)} aoTocar={() => { setMudando(false); aoJuntar(i); }} />}
            <Acao titulo={tr('Deixar como está')} aoTocar={() => setMudando(false)} />
          </Fila>
        </>
      ) : (
        <Fila>
          <Acao titulo={tr('Corrigir um acorde')} rotulo={tr('Corrigir um acorde de {0}, aos {1}', p.nome, minutos(p.em))} aoTocar={() => setCorrigindo('escolher')} />
          <Acao titulo={tr('Mudar esta parte')} rotulo={tr('Mudar o nome ou o tamanho de {0}, aos {1}', p.nome, minutos(p.em))} aoTocar={() => setMudando(true)} />
          {(['voz', 'baixo'] as const).map((quem) => linhas[quem].length > 2 && (
            <Acao key={quem} titulo={`${vendo === quem ? tr('Fechar') : tr('Ver')} ${LINHA[quem].curta}`} rotulo={tr('{0} {1} de {2}, aos {3}', vendo === quem ? tr('Fechar') : tr('Ver'), LINHA[quem].curta, p.nome, minutos(p.em))} aoTocar={() => setVendo((v) => (v === quem ? null : quem))} />
          ))}
        </Fila>
      )}
      {vendo && (
        <>
          <Texto suave>{LINHA[vendo].aviso}</Texto>
          <SoloNoInstrumento key={vendo} notas={linhas[vendo]} nome={nomeNaMusica(a)} titulo={LINHA[vendo].titulo} acordes={vendo === 'voz' ? acordes : undefined} gravacao={naGravacao} correcao={correcaoDe(vendo, p, mudadas, aoMudarNotas)} />
        </>
      )}
    </Cartao>
  );
});

/** O acorde que a pessoa ouviu no lugar do que o app achou. */
function CorrigirAcorde({ compassos, qual, corrigido, aoOuvir, aoCorrigir, aoFechar }: {
  compassos: Analise['compassos']; /** Nulo até a pessoa escolher. */ qual: number | null; corrigido: boolean;
  aoOuvir: (qual: number) => void; aoCorrigir: (quais: number[], nomes: string[] | null) => void; aoFechar: () => void;
}) {
  const [texto, setTexto] = useState(() => (qual === null ? '' : compassos[qual]!.acordes.map((x) => x.nome).join(' ')));
  const iguais = useMemo(() => (qual === null ? [] : iguaisA(compassos, qual)), [compassos, qual]);
  if (qual === null) return <><View accessibilityLiveRegion="polite"><Texto forte>{tr('Toque no compasso que está errado.')}</Texto></View><Fila><Acao titulo={tr('Deixar como está')} aoTocar={aoFechar} /></Fila></>;
  const { acordes, naoEntendi } = lerSequencia(texto, MAIS_NO_COMPASSO);
  const pronto = acordes.length > 0 && naoEntendi.length === 0;
  return (
    <>
      <Texto forte>{tr('Compasso {0}', qual + 1)}</Texto>
      <Campo accessibilityLabel={tr('Acordes do compasso {0}', qual + 1)} placeholder={tr('Ex.: Em ou G D')} value={texto} onChangeText={setTexto} autoCapitalize="none" autoCorrect={false} maxLength={40} onSubmitEditing={() => pronto && aoCorrigir([qual], acordes)} />
      {naoEntendi.length > 0 ? <Texto suave>{tr('Não conheço {0}.', naoEntendi.join(', '))}</Texto> : <Texto suave>{tr('Dois acordes no mesmo compasso vão separados por espaço.')}</Texto>}
      <Fila>
        {pronto && <Acao titulo={tr('Trocar aqui')} aoTocar={() => aoCorrigir([qual], acordes)} />}
        {pronto && iguais.length > 1 && <Acao titulo={tr('Trocar nos {0} iguais', iguais.length)} rotulo={tr('Trocar nos {0} compassos iguais a este, na música inteira', iguais.length)} aoTocar={() => aoCorrigir(iguais, acordes)} />}
        <Acao titulo={tr('Ouvir o compasso')} aoTocar={() => aoOuvir(qual)} />
        {corrigido && <Acao titulo={tr('Voltar ao que o app ouviu')} aoTocar={() => aoCorrigir([qual], null)} />}
        <Acao titulo={tr('Deixar como está')} aoTocar={aoFechar} />
      </Fila>
    </>
  );
}

const estilos = StyleSheet.create({
  tom: { flexDirection: 'row', alignItems: 'center', gap: espaco.p },
  resumo: { fontFamily: fontes.titulo, fontSize: 22, color: cores.texto },
  visor: { alignItems: 'center', backgroundColor: cores.primariaClara, borderRadius: raio.campo, padding: espaco.m },
  parte: { fontFamily: fontes.textoForte, fontSize: 15, color: cores.primariaTexto },
  acorde: { fontFamily: fontes.titulo, fontSize: 56, lineHeight: 68, color: cores.texto },
  depois: { fontFamily: fontes.textoMedio, fontSize: 15, color: cores.textoSuave },
  linha: { flexDirection: 'row', gap: espaco.pp },
  compasso: { flex: 1, minHeight: 44, borderWidth: 2, borderColor: 'transparent', borderRadius: 10, backgroundColor: cores.primariaClara, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  cifra: { fontFamily: fontes.textoForte, fontSize: 15, color: cores.texto, textAlign: 'center' },
});
