import { tr } from '@/lib/idioma';
import type { Etapa } from '@mgb/escuta';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { api } from '@/lib/api';
import { donoDe } from '@/lib/banda/guarda-faixas';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { dataBonita } from '@/lib/datas';
import { BarraProgresso } from '@/lib/ensino/passo';
import { TocarOQueOuvi } from '@/lib/ensino/tocar-o-que-ouvi';
import { type Acerto, comAcertos } from '@/lib/escuta/acertos';
import { Aproveitar } from '@/lib/escuta/aproveitar';
import { chaveDaAvulsa, MAIS_ESCUTAS, manterNomes, minutosQueFaltam, queSobram, renomear, temposDoCompasso } from '@/lib/escuta/contas';
import { type EscutaGuardada, esquecerEscuta, esquecerFaixasDaEscuta, guardarEscuta, guardarFaixasDaEscuta, lerEscuta, lerFaixasDaEscuta, listarEscutas } from '@/lib/escuta/guarda-escuta';
import { comNotas, type NotaMudada } from '@/lib/escuta/notas-corrigidas';
import { dividirParte, juntarPartes, levarPartes } from '@/lib/escuta/partes';
import { noTom } from '@/lib/escuta/outro-tom';
import { criarOuvinte, daParaOuvir, daParaSeparar, PAROU, type Faixas, type Ouvinte } from '@/lib/escuta/ouvinte';
import { PartituraGravada } from '@/lib/escuta/partitura-gravada';
import { Resultado } from '@/lib/escuta/resultado';
import { useIgreja } from '@/lib/igreja-atual';
import { escolherArquivo } from '@/lib/musicas/arquivo-partitura';
import { Acao, Aviso, Fila } from '@/lib/musicas/campos-musica';
import { espaco } from '@/lib/tema';
import { BotaoVoltar } from '@/lib/voltar';
import type { Analise } from '@mgb/escuta';

const ISOLOU = 'mgb.tela-isolada';

/**
 * Separar usa vários núcleos do computador, e o navegador só deixa se a página tiver vindo do servidor com os cabeçalhos
 * de isolamento (services/api/src/protecoes.ts). Quem chega andando pelo app precisa carregar a página uma vez.
 */
function useIsolada(endereco: string) {
  useEffect(() => {
    if (!daParaSeparar()) return;
    try {
      if (window.crossOriginIsolated) { sessionStorage.removeItem(ISOLOU); return; }
      if (sessionStorage.getItem(ISOLOU)) return;
      sessionStorage.setItem(ISOLOU, '1');
      window.location.replace(endereco);
    } catch { /* sem isolamento só fica mais devagar */ }
  }, [endereco]);
}

interface Escuta { /** Onde fica guardada. */ dono: string; nome: string; gravacao: Blob; /** O que o app ouviu, sem as correções. */ analise: Analise; acertos: Acerto[]; notas: NotaMudada[]; /** Dividiu ou juntou partes. */ partesDaPessoa: boolean; faixas: Faixas | null; /** Quando foi ouvida, se veio guardada. */ de?: string }
/** A conta nova da mesma gravação, com os nomes e as divisões que a pessoa deu às partes. */
const comAsPartesDe = (antes: Escuta | null, nova: Analise): Analise =>
  ({ ...nova, partes: antes?.partesDaPessoa ? levarPartes(antes.analise.partes, nova.compassos, nova.partes) : manterNomes(antes?.analise.partes ?? [], nova.partes) });
const comFaixas = async (g: EscutaGuardada): Promise<Escuta> =>
  ({ dono: g.dono, nome: g.nome, gravacao: g.gravacao, analise: g.analise, acertos: g.acertos ?? [], notas: g.notas ?? [], partesDaPessoa: g.partesDaPessoa ?? false, faixas: await lerFaixasDaEscuta(g.dono).catch(() => null), de: g.quando });
const FAZENDO: Record<Etapa, string> = { baixar: tr('Preparando o app para ouvir…'), separar: tr('Separando os instrumentos…'), ouvir: tr('Achando os acordes e as partes…') };

/** A pessoa põe uma gravação e o app devolve tom, acordes, partes, solos e, no computador, os instrumentos separados. */
export default function OuvirMusica() {
  const p = useLocalSearchParams<{ igrejaId?: string; musica?: string; versao?: string; /** De onde a pessoa veio, para o Voltar depois que a página recarrega. */ de?: string }>();
  useIsolada(`/ouvir-musica?${new URLSearchParams(Object.entries(p).filter((x): x is [string, string] => typeof x[1] === 'string'))}`);
  const { token, igrejaId, usuarioId } = useIgreja(p.igrejaId);
  const musica = useQuery({ queryKey: ['musica', igrejaId, p.musica], queryFn: () => api.musica(token!, igrejaId!, p.musica!), enabled: !!token && !!igrejaId && !!p.musica });
  const versao = musica.data?.versoes.find((v) => v.id === p.versao) ?? null;
  const alvo = musica.data && versao && token && igrejaId && usuarioId ? { musica: musica.data, versao, igrejaId, token, usuarioId } : null;
  const dono = donoDe(usuarioId ?? 'sem-conta', p.versao ?? 'avulsa');

  const [arquivo, setArquivo] = useState<File | null>(null);
  const [andando, setAndando] = useState<{ etapa: Etapa; feito: number; desde: number } | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [escuta, setEscuta] = useState<Escuta | null>(null);
  /** As gravações que não são de nenhuma música do cadastro. */
  const [avulsas, setAvulsas] = useState<EscutaGuardada[]>([]);
  const ouvinte = useRef<Ouvinte | null>(null);
  const [subir, setSubir] = useState(0);
  /** A gravação que o trabalhador tem na memória, pronta para refazer a conta. */
  const naMemoria = useRef<string | null>(null);
  const [refazendo, setRefazendo] = useState(false);
  /** A de agora, para quem estava esperando a conta: a pessoa pode ter corrigido algo no meio. */
  const atual = useRef(escuta);
  useEffect(() => { atual.current = escuta; }, [escuta]);
  useEffect(() => () => ouvinte.current?.fechar(), []);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    let fim = false;
    void (async () => {
      const lista = p.versao ? [] : await listarEscutas(dono);
      if (!fim) setAvulsas(lista);
      const g = p.versao ? await lerEscuta(dono) : lista[0];
      if (!g) return;
      const pronta = await comFaixas(g);
      if (!fim) setEscuta((e) => e ?? pronta);
    })().catch(() => undefined);
    return () => { fim = true; };
  }, [dono, p.versao]);
  const abrir = async (g: EscutaGuardada) => {
    const pronta = await comFaixas(g);
    ouvinte.current?.fechar();
    naMemoria.current = null;
    setRefazendo(false);
    setSubir(0);
    setErro(null);
    setArquivo(null);
    setEscuta(pronta);
  };

  const guardar = (e: Escuta) => {
    setEscuta(e);
    void (async () => {
      await guardarEscuta({ dono: e.dono, nome: e.nome, gravacao: e.gravacao, analise: e.analise, acertos: e.acertos, notas: e.notas, partesDaPessoa: e.partesDaPessoa, quando: e.de ?? new Date().toISOString() });
      if (p.versao) return;
      for (const velha of queSobram(await listarEscutas(dono))) await esquecerEscuta(velha.dono);
      setAvulsas(await listarEscutas(dono));
    })().catch(() => undefined);
  };
  /** `antes` é a escuta desta mesma gravação: o que a pessoa acertou nela continua valendo, e ela volta para a tela se parar ou der errado. */
  const ouvir = async (gravacao: File, separar: boolean, antes: Escuta | null = null) => {
    setErro(null);
    setEscuta(null);
    naMemoria.current = null;
    setRefazendo(false);
    if (!antes) setSubir(0);
    ouvinte.current?.fechar();
    const o = ouvinte.current = criarOuvinte((etapa, feito) => setAndando((a) => ({ etapa, feito, desde: a?.etapa === etapa ? a.desde : Date.now() })));
    setAndando({ etapa: 'baixar', feito: 0, desde: Date.now() });
    try {
      const r = await o.ouvir(gravacao, separar, antes ? { bpm: antes.analise.bpm, compasso: antes.analise.tempos, desloca: antes.analise.desloca } : { bpm: versao?.bpm ?? null, compasso: temposDoCompasso(versao?.compasso ?? null) });
      // Separar demora: quem volta outro dia encontra os instrumentos. Sem espaço, valem só agora.
      const nome = gravacao.name.replace(/\.[^.]+$/, '');
      const onde = antes?.dono ?? (p.versao ? dono : chaveDaAvulsa(avulsas, dono, nome, Date.now()));
      await esquecerFaixasDaEscuta(onde).catch(() => undefined);
      naMemoria.current = onde;
      if (r.faixas) void guardarFaixasDaEscuta(onde, r.faixas).catch(() => undefined);
      guardar({ dono: onde, nome, gravacao: new Blob([gravacao], { type: gravacao.type }), analise: comAsPartesDe(antes, r.analise), acertos: antes?.acertos ?? [], notas: antes?.notas ?? [], partesDaPessoa: antes?.partesDaPessoa ?? false, faixas: r.faixas });
      setArquivo(null);
    } catch (e) {
      o.fechar();
      setEscuta(antes);
      if ((e as Error).message !== PAROU) setErro((e as Error).message);
    }
    setAndando(null);
  };
  const refazer = async (pedido: { bpm: number; compasso: number; desloca?: number }) => {
    if (!escuta || refazendo) return;
    setErro(null);
    setRefazendo(true);
    let o = ouvinte.current;
    try {
      let r;
      if (o?.podeMontar() && naMemoria.current === escuta.dono) r = await o.montar(pedido);
      else {
        o?.fechar();
        o = ouvinte.current = criarOuvinte(() => undefined);
        r = await o.reabrir(escuta.gravacao, escuta.faixas, escuta.analise, pedido);
        if (ouvinte.current === o) naMemoria.current = escuta.dono;
      }
      const agora = atual.current;
      if (ouvinte.current !== o || agora?.dono !== escuta.dono) return;
      guardar({ ...agora, analise: comAsPartesDe(agora, r.analise) });
    } catch (e) {
      if (ouvinte.current !== o) return;
      setErro((e as Error).message);
    }
    setRefazendo(false);
  };
  const escolher = () => { setErro(null); void escolherArquivo('audio/*', async (f) => f).then((f) => f && setArquivo(f)); };
  const analise = useMemo(() => escuta && comNotas(comAcertos(escuta.analise, escuta.acertos), escuta.notas), [escuta]);
  const noTomDaPessoa = useMemo(() => analise && noTom(analise, subir), [analise, subir]);
  const faltam = andando && minutosQueFaltam(andando.feito, Date.now() - andando.desde);
  const separa = Platform.OS === 'web' && daParaSeparar();

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Ouvir uma gravação'), headerLeft: () => <BotaoVoltar para={p.musica ? { pathname: '/musica/[id]', params: { id: p.musica, ...(p.igrejaId && { igrejaId: p.igrejaId }) } } : p.de === 'escola' ? '/escola' : '/musicas'} /> }} />
      {Platform.OS !== 'web' || !daParaOuvir() ? (
        <Cartao><Texto>{tr('Por enquanto, ouvir uma gravação funciona no navegador. Abra o MyGospelBand pelo Chrome, Edge, Firefox ou Safari.')}</Texto></Cartao>
      ) : andando ? (
        <Cartao titulo={FAZENDO[andando.etapa]}>
          <BarraProgresso etapa={andando.feito * 100 - 1} total={99} />
          <Texto suave>{[andando.etapa === 'separar' && tr('Esta é a parte demorada, e o computador fica mais lento enquanto isso.'), faltam && tr('Falta mais ou menos {0}.', faltam === 1 ? '1 minuto' : `${faltam} minutos`), tr('Deixe esta tela aberta.')].filter(Boolean).join(' ')}</Texto>
          <Fila><Acao titulo={tr('Parar')} aoTocar={() => ouvinte.current?.parar()} /></Fila>
        </Cartao>
      ) : (
        <Cartao titulo={versao && musica.data ? `${musica.data.titulo}, ${versao.nome}` : tr('Ponha a música')}>
          {!escuta && !arquivo && <Texto>{tr('O app ouve a gravação e monta um rascunho: tom, andamento, acordes e partes. No computador, separa também voz, bateria, baixo e os outros, e procura os solos.')}</Texto>}
          {arquivo && <Texto forte>{arquivo.name}</Texto>}
          {escuta?.de && !arquivo && <Texto>{tr('Esta é a escuta de "{0}", feita {1}.', escuta.nome, dataBonita(escuta.de))}</Texto>}
          {arquivo ? (
            <>
              {separa && <Botao titulo={tr('Separar os instrumentos e cifrar')} onPress={() => void ouvir(arquivo, true)} />}
              <Botao secundario={separa} titulo={separa ? tr('Só cifrar, mais rápido') : tr('Ouvir e cifrar')} onPress={() => void ouvir(arquivo, false)} />
              <Texto suave>{separa
                ? tr('Separar pode levar mais tempo que a própria música, conforme o computador. Só cifrar leva menos de um minuto na maioria deles.')
                : tr('Separar os instrumentos e achar os solos pede um computador com 8 GB de memória ou mais.')}</Texto>
              <Fila><Acao titulo={tr('Escolher outro arquivo')} aoTocar={escolher} /></Fila>
            </>
          ) : escuta ? (
            <>
              {separa && !escuta.faixas && (
                <>
                  <Botao secundario titulo={tr('Separar os instrumentos')} onPress={() => void ouvir(new File([escuta.gravacao], `${escuta.nome}.som`, { type: escuta.gravacao.type }), true, escuta)} />
                  <Texto suave>{tr('Para ouvir cada um, tirar o seu e achar os solos. Pode levar mais tempo que a própria música.')}</Texto>
                </>
              )}
              {separa && escuta.faixas && <Texto suave>{tr('Os instrumentos separados ficam neste aparelho até você separar outra música.')}</Texto>}
              <Fila>
                <Acao titulo={tr('Ouvir outra gravação')} aoTocar={escolher} />
                <Acao titulo={tr('Esquecer esta')} aoTocar={() => { setEscuta(null); setAvulsas((l) => l.filter((x) => x.dono !== escuta.dono)); void esquecerEscuta(escuta.dono).catch(() => undefined); }} />
              </Fila>
            </>
          ) : <Botao titulo={tr('Escolher o áudio')} onPress={escolher} />}
          {erro && <Aviso>{erro}</Aviso>}
          <Texto suave>{tr('Use só gravação que a igreja pode usar, como a da própria banda ou uma comprada. O áudio não sai deste aparelho.')}</Texto>
        </Cartao>
      )}
      {!andando && avulsas.some((g) => g.dono !== escuta?.dono) && (
        <Cartao titulo={tr('Outras gravações suas')}>
          {avulsas.filter((g) => g.dono !== escuta?.dono).map((g) => (
            <View key={g.dono} style={{ gap: espaco.p }}>
              <Texto forte>{g.nome}</Texto>
              <Texto suave>{[g.analise.tom && tr('Tom {0}', g.analise.tom), `${Math.round(g.analise.bpm)} BPM`, dataBonita(g.quando)].filter(Boolean).join(' · ')}</Texto>
              <Fila><Acao titulo={tr('Abrir')} rotulo={tr('Abrir {0}', g.nome)} aoTocar={() => void abrir(g).catch(() => setErro(tr('Não consegui abrir esta gravação.')))} /></Fila>
            </View>
          ))}
          <Texto suave>{tr('Ficam só neste aparelho, até {0}. Passando disso, sai a mais antiga.', MAIS_ESCUTAS)}</Texto>
        </Cartao>
      )}
      {escuta && analise && !andando && (
        <>
          <Texto suave>{tr('É um rascunho feito pelo app, e ele erra. Confira de ouvido antes de passar para a banda.')}</Texto>
          <Resultado key={escuta.dono} analise={analise} acertos={escuta.acertos} aoAcertar={(acertos) => guardar({ ...escuta, acertos })} mudadas={escuta.notas} aoMudarNotas={(notas) => guardar({ ...escuta, notas })} gravacao={escuta.gravacao} faixas={escuta.faixas} subir={subir} aoSubir={setSubir} tomDaIgreja={versao?.tom ?? null} refazendo={refazendo} aoRefazer={(q) => void refazer(q)}
            aoRenomear={(qual, nome) => guardar({ ...escuta, analise: { ...escuta.analise, partes: renomear(escuta.analise.partes, qual, nome) } })}
            aoDividir={(qual, compasso) => guardar({ ...escuta, partesDaPessoa: true, analise: { ...escuta.analise, partes: dividirParte(escuta.analise.partes, escuta.analise.compassos, qual, compasso) } })}
            aoJuntar={(qual) => guardar({ ...escuta, partesDaPessoa: true, analise: { ...escuta.analise, partes: juntarPartes(escuta.analise.partes, qual) } })} />
          <PartituraGravada key={`partitura ${escuta.dono}`} analise={analise} gravacao={escuta.gravacao} faixas={escuta.faixas} subir={subir} nome={musica.data?.titulo ?? escuta.nome} />
          <TocarOQueOuvi musica={noTomDaPessoa!} />
          <Aproveitar analise={analise} faixas={escuta.faixas} alvo={alvo} nome={escuta.nome} />
        </>
      )}
    </Tela>
  );
}
