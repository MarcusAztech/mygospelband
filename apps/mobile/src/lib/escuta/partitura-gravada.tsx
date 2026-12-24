import { tr } from '@/lib/idioma';
import { type Analise, type NotaOuvida, type OuvirComo, partituraEmMusicXml } from '@mgb/escuta';
import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { baixar } from '../baixar';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { BarraProgresso } from '../ensino/passo';
import { Acao, Aviso, Fila, Rotulo } from '../musicas/campos-musica';
import { ABA_BLOQUEADA, abrirFolha } from '../musicas/imprimir';
import { trechosDaPartitura } from '../ensino/partitura-no-instrumento';
import { Pilulas } from '../pilulas';
import { minutosQueFaltam, nomeNaMusica } from './contas';
import { folhaDaPartitura } from './desenho-da-partitura';
import { EstudarPartitura } from './estudar-partitura';
import { criarTranscritor, type Faixas, PAROU } from './ouvinte';
import { noTom } from './outro-tom';
import { deOndeVem, ehMelodia, faixaDe, INSTRUMENTOS_DA_PARTITURA, LEITORES, ondeEstudar, partituraDe, QUEM_LE, type QuemLe } from './partitura-da-gravacao';
import { Pauta } from './pauta';
import { espaco } from '../tema';

/** Escreve a partitura de um instrumento da gravação, para ver, imprimir ou corrigir noutro programa. */
export function PartituraGravada({ analise, gravacao, faixas, subir, nome }: {
  /** Já com as correções da pessoa, no tom da gravação. */
  analise: Analise; gravacao: Blob; faixas: Faixas | null; subir: number; nome: string;
}) {
  const [como, setComo] = useState<OuvirComo | null>(null);
  const [quem, setQuem] = useState<QuemLe>('soa');
  /** O que já foi ouvido só para a partitura: demora, então vale enquanto a tela estiver aberta. */
  const [ouvidas, setOuvidas] = useState<Partial<Record<OuvirComo, NotaOuvida[]>>>({});
  const [andando, setAndando] = useState<{ feito: number; desde: number } | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const transcritor = useRef<ReturnType<typeof criarTranscritor> | null>(null);
  useEffect(() => () => transcritor.current?.parar(), []);
  // Separar os instrumentos depois muda de onde as notas vêm.
  useEffect(() => { transcritor.current?.parar(); setOuvidas({}); }, [faixas]);

  const fonte = useMemo(() => (como ? deOndeVem(analise, como, gravacao, faixas) : null), [analise, como, gravacao, faixas]);
  const notas = fonte && 'notas' in fonte ? fonte.notas : como && ouvidas[como];
  const pronta = useMemo(() => (como && notas ? partituraDe(analise, como, notas, { subir, quem }) : null), [analise, como, notas, subir, quem]);
  const trechos = useMemo(() => (pronta ? trechosDaPartitura(pronta.partitura) : []), [pronta]);
  const [pedaco, setPedaco] = useState(0);
  const estudo = useRef<ComponentRef<typeof View>>(null);
  const qual = Math.min(pedaco, trechos.length - 1);
  const nomeDaNota = useMemo(() => nomeNaMusica(noTom(analise, subir)), [analise, subir]);
  const instrumento = como && (ehMelodia(como) ? tr('{0}, para {1}', como === 'voz' ? tr('Melodia cantada') : tr('Solo'), LEITORES[quem].rotulo.toLowerCase()) : INSTRUMENTOS_DA_PARTITURA.find((i) => i.valor === como)!.rotulo);

  const ouvir = async () => {
    if (!como || !fonte || !('som' in fonte)) return;
    setErro(null);
    const desde = Date.now();
    setAndando({ feito: 0, desde });
    const t = transcritor.current = criarTranscritor((feito) => setAndando({ feito, desde }));
    try {
      const achadas = await t.ouvir(fonte.som, como);
      setOuvidas((o) => ({ ...o, [como]: achadas }));
    } catch (e) { if ((e as Error).message !== PAROU) setErro((e as Error).message); }
    setAndando(null);
  };
  const imprimir = async () => {
    if (!pronta || !instrumento) return;
    setErro(null);
    try { if (!abrirFolha(await folhaDaPartitura(pronta.partitura, { titulo: nome, instrumento }))) setErro(ABA_BLOQUEADA); }
    catch { setErro(tr('Não consegui montar a folha. Tente de novo.')); }
  };
  const faltam = andando && minutosQueFaltam(andando.feito, Date.now() - andando.desde);

  return (
    <Cartao titulo={tr('Partitura')}>
      {analise.compassos.length === 0 ? <Texto suave>{tr('O app não achou os compassos desta gravação, e sem eles não dá para escrever a partitura.')}</Texto> : andando ? (
        <>
          <Texto forte>{tr('Ouvindo nota por nota…')}</Texto>
          <BarraProgresso etapa={andando.feito * 100 - 1} total={99} />
          <Texto suave>{[faltam && tr('Falta mais ou menos {0}.', faltam === 1 ? '1 minuto' : `${faltam} minutos`), tr('Deixe esta tela aberta.')].filter(Boolean).join(' ')}</Texto>
          <Fila><Acao titulo={tr('Parar')} aoTocar={() => transcritor.current?.parar()} /></Fila>
        </>
      ) : (
        <>
          <Texto>{tr('Escolha o instrumento e o app escreve o que ele toca.')}</Texto>
          <Pilulas opcoes={INSTRUMENTOS_DA_PARTITURA} valor={como} aoEscolher={(v) => { setErro(null); setComo(v); }} />
          {como && ehMelodia(como) && (
            <>
              <Rotulo>{tr('Quem vai ler')}</Rotulo>
              <Pilulas opcoes={QUEM_LE.map((q) => ({ valor: q, rotulo: LEITORES[q].rotulo }))} valor={quem} aoEscolher={setQuem} />
            </>
          )}
          {como && !notas && (
            <>
              <Texto suave>{faixas
                ? (como === 'piano' || como === 'violao' ? tr('O app usa o som dos outros instrumentos, sem voz, baixo e bateria. Violão, guitarra e teclado juntos saem misturados na mesma partitura.') : tr('O app vai ouvir só este instrumento.'))
                : tr('Os instrumentos não estão separados. Só sai certo se a gravação tiver este instrumento sozinho.')}</Texto>
              <Botao titulo={tr('Escrever a partitura')} onPress={() => void ouvir()} />
            </>
          )}
          {como && notas && !pronta && <Texto suave>{tr('Não ouvi notas deste instrumento nesta gravação.')}</Texto>}
          {pronta && instrumento && (
            <>
              <Pauta partitura={pronta.partitura} diz={tr('Partitura: {0}, {1} compassos.', instrumento, pronta.partitura.compassos.length)} marcados={trechos[qual]!} aoTocar={(c) => { setPedaco(trechos.findIndex((t) => c < t.ate)); (estudo.current as unknown as HTMLElement | null)?.scrollIntoView(); }} />
              {pronta.oitavas !== 0 && <Texto suave>{tr('Escrita {0} {1} da gravação, para ficar fácil de ler.', Math.abs(pronta.oitavas) === 1 ? tr('uma oitava') : tr('{0} oitavas', Math.abs(pronta.oitavas)), pronta.oitavas > 0 ? tr('acima') : tr('abaixo'))}</Texto>}
              <Texto suave>{tr('Toque num compasso para estudar esse pedaço no instrumento e na gravação.')}</Texto>
              <View ref={estudo} style={{ gap: espaco.p }}>
                <EstudarPartitura key={`${como} ${quem}`} partitura={pronta.partitura} trechos={trechos} qual={qual} aoIr={setPedaco} onde={ondeEstudar(como!, quem)} nome={nomeDaNota} gravacao={gravacao} sozinho={faixas && faixaDe(como!, faixas)} subir={subir} />
              </View>
              <Texto suave>{tr('É um rascunho: o ritmo sai arredondado e pode haver nota a mais ou a menos. Para corrigir, abra o arquivo no MuseScore, que é grátis.')}</Texto>
              <Fila>
                <Acao titulo={tr('Imprimir ou salvar em PDF')} aoTocar={() => void imprimir()} />
                <Acao titulo={tr('Baixar para o MuseScore')} aoTocar={() => baixar(partituraEmMusicXml(pronta.partitura, { titulo: nome, instrumento }), `${nome} - ${instrumento}.musicxml`, 'application/vnd.recordare.musicxml+xml')} />
              </Fila>
            </>
          )}
          {erro && <Aviso>{erro}</Aviso>}
        </>
      )}
    </Cartao>
  );
}
