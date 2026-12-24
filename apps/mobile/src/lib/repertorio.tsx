import { tr } from '@/lib/idioma';
import { comArranjo, MAXIMO_RECADO_MUSICA, TEMAS, type Culto, type ItemRepertorio, type Musica, type ParteMapa } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect, useRouter } from 'expo-router';
import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from './api';
import { Botao, Campo } from './campos';
import { Cartao, Texto } from './componentes';
import { dataBonita } from './datas';
import { linkWhatsappGrupo } from './mensagem-culto';
import { linkWhatsapp } from './ministerio/escala';
import { Acao, Aviso, Fila, mover, Redondo, Rotulo } from './musicas/campos-musica';
import { aproximarTons, moverTom } from './musicas/ajustar-lista';
import { mudarItem } from './musicas/arranjo';
import { Arranjo } from './musicas/arranjo-tela';
import { conferirLista } from './musicas/conferir-lista';
import { ColarRepertorio, type Colada } from './musicas/colar-repertorio-tela';
import { Declaracao } from './musicas/comunidade';
import { cultoDoEnsaio, mesmasMusicas } from './musicas/culto-do-ensaio';
import { andamentoDaMusica, opcoesDeAndamento, type Andamento } from './musicas/andamento';
import { alternarCombinado, COMBINADOS, temCombinado } from './musicas/combinados';
import { textoHinario } from './musicas/hinario';
import { daIgrejaPrimeiro, emUso, fazTempo, filtrarMusicas, resumoVersao, NOME_SITUACAO, NOME_TEMA, sugeridas, tempoDoRepertorio, textoSugestao, textoTempo, textoUso, tomSugerido, versaoPrincipal } from './musicas/dados';
import { cantor, dividirVozes, vozesDaEscala, type Voz } from './musicas/dividir-vozes';
import { aoMudarQuemCanta, cantaEsta, tomDaPessoa, type Cantor } from './musicas/versao-de-quem-canta';
import { fecharAberta, guardarAberta, retomarAberta } from './musicas/lista-aberta';
import { parecidas } from './musicas/parecidas';
import { usePelaLetra } from './musicas/pela-letra';
import { filtrarRepertorios, POUCOS_REPERTORIOS } from './musicas/filtrar-repertorios';
import { pegarRecemCadastrada } from './musicas/recem-cadastrada';
import { QuemCanta } from './musicas/quem-canta';
import { PainelSugerir } from './musicas/sugerir-lista-tela';
import { useVoo } from './movimento/voo';
import { Pilulas } from './pilulas';
import { SeletorTom } from './seletor-tom';
import { cores, espaco, fontes } from './tema';
import { passaFacil, passagem } from './tom';

export interface ItemRascunho { musicaId: string; titulo: string; tom: string; versaoId: string | null; cantaId: string | null; recado: string; arranjo: ParteMapa[] | null }

export const paraRascunho = (itens: ItemRepertorio[]): ItemRascunho[] =>
  itens.map((r) => ({ musicaId: r.musicaId, titulo: r.titulo, tom: r.tom ?? '', versaoId: r.versao?.id ?? null, cantaId: r.canta?.id ?? null, recado: r.recado ?? '', arranjo: r.arranjo ?? null }));

export const paraEnviar = (itens: ItemRascunho[]) =>
  itens.map((i) => ({ musicaId: i.musicaId, versaoId: i.versaoId, tom: i.tom || undefined, cantaId: i.cantaId, recado: i.recado.trim() || null, arranjo: i.arranjo }));

const MAXIMO_ITENS = 30;
const PAGINA = 5;
const NENHUMA: Musica[] = [];
const SEM_VOZES: Voz[] = [];

export const itemDaMusica = (m: Musica): ItemRascunho => {
  const v = versaoPrincipal(m);
  return { musicaId: m.id, titulo: m.titulo, tom: tomSugerido(m, v), versaoId: v?.id ?? null, cantaId: null, recado: '', arranjo: null };
};
/** A música já com quem canta, na versão e no tom da pessoa. */
const itemDeQuemCanta = (m: Musica, c: Cantor): ItemRascunho => {
  const base = itemDaMusica(m);
  return { ...base, cantaId: c.id, ...aoMudarQuemCanta(base, m, null, c) };
};
const textoDeQuemCanta = (m: Musica, c: Cantor): string => {
  const { versaoId, tom } = itemDeQuemCanta(m, c);
  const versao = m.versoes.find((v) => v.id === versaoId);
  return [versao && resumoVersao(versao), tom && tr('tom {0}', tom)].filter(Boolean).join(' · ');
};

/** O tom e a versão escritos na lista valem mais que os de sempre. */
const itemColado = ({ musica, tom, versaoId }: Colada): ItemRascunho => {
  const base = itemDaMusica(musica);
  const versao = musica.versoes.find((v) => v.id === versaoId);
  return versao ? { ...base, versaoId: versao.id, tom: tom ?? tomSugerido(musica, versao) } : { ...base, tom: tom ?? base.tom };
};

/** Lista de músicas do repertório: ordem, versão e tom de cada uma, e a busca para adicionar. */
export function EditorItens({ itens, aoMudar, igrejaId, token, vozes = SEM_VOZES }: {
  itens: ItemRascunho[]; aoMudar: (f: (v: ItemRascunho[]) => ItemRascunho[]) => void; igrejaId: string; token: string;
  /** Quem está na escala para cantar: dá para ver só as músicas de cada um. */
  vozes?: Voz[];
}) {
  const router = useRouter();
  const musicas = useQuery({ queryKey: ['musicas-igreja', igrejaId], queryFn: () => api.musicasDaIgreja(token, igrejaId) });
  const [busca, setBusca] = useState('');
  const [colando, setColando] = useState(false);
  const [tirada, setTirada] = useState<{ item: ItemRascunho; n: number } | null>(null);
  const [movendo, setMovendo] = useState<string | null>(null);
  const [trocando, setTrocando] = useState<string | null>(null);
  const porId = useMemo(() => new Map((musicas.data?.itens ?? []).map((m) => [m.id, m])), [musicas.data]);
  const esquecidas = useMemo(() => fazTempo(musicas.data?.itens ?? []).filter((m) => !itens.some((i) => i.musicaId === m.id)), [musicas.data, itens]);
  const pedidas = useMemo(() => sugeridas(musicas.data?.itens ?? []).filter((m) => !itens.some((i) => i.musicaId === m.id)), [musicas.data, itens]);
  const [grupo, setGrupo] = useState<'sugeridas' | 'esquecidas' | 'momento' | null>(null);
  const [tema, setTema] = useState<string | null>(null);
  const [combina, setCombina] = useState(false);
  const [andamento, setAndamento] = useState<Andamento | null>(null);
  const [vozId, setVozId] = useState<string | null>(null);
  const [quantas, setQuantas] = useState(PAGINA);
  const comMusicas = useMemo(() => vozes.map((v) => ({ ...v, quantas: (musicas.data?.itens ?? []).filter((m) => emUso(m) && cantaEsta(m, cantor(v))).length })).filter((v) => v.quantas > 0), [vozes, musicas.data]);
  const voz = comMusicas.find((v) => v.id === vozId) ?? null;
  // Só os momentos que alguma música em uso tem viram filtro.
  const temas = useMemo(() => TEMAS.filter((t) => (musicas.data?.itens ?? []).some((m) => emUso(m) && m.temas.includes(t))), [musicas.data]);
  const andamentos = useMemo(() => opcoesDeAndamento((musicas.data?.itens ?? []).filter(emUso)), [musicas.data]);
  const ultimoTom = itens[itens.length - 1]?.tom ?? '';
  const possiveis = useMemo(() => {
    const jaTem = new Set(itens.map((i) => i.musicaId));
    // Quem digita procura em tudo: senão o app ofereceria cadastrar de novo uma música que já existe.
    const doGrupo = busca ? [] : grupo === 'sugeridas' ? pedidas : grupo === 'esquecidas' ? esquecidas : [];
    const base = doGrupo.length > 0 ? doGrupo : daIgrejaPrimeiro(musicas.data?.itens ?? []);
    return filtrarMusicas(base, busca, !busca && grupo === 'momento' ? tema : null)
      .filter((m) => !jaTem.has(m.id) && (busca || (emUso(m) && (!andamento || andamentoDaMusica(m) === andamento) && (!voz || cantaEsta(m, cantor(voz)))
        && (!combina || !ultimoTom || passaFacil(ultimoTom, (voz && tomDaPessoa(m, cantor(voz))) ?? tomSugerido(m, versaoPrincipal(m)))))));
  }, [busca, musicas.data, itens, grupo, pedidas, esquecidas, tema, combina, ultimoTom, andamento, voz]);
  const encontradas = possiveis.slice(0, busca ? 8 : quantas);

  const letra = usePelaLetra({ igrejaId, token, busca, musicas: musicas.data?.itens ?? NENHUMA });
  const pelaLetra = letra.achadas.filter(({ musica }) => !encontradas.includes(musica) && !itens.some((i) => i.musicaId === musica.id)).slice(0, 5);

  const trocar = (n: number, p: Partial<ItemRascunho>) => aoMudar((v) => v.map((x, k) => (k === n ? mudarItem(x, p) : x)));
  const adicionar = useCallback((m: Musica, c?: Cantor | null) => {
    aoMudar((l) => [...l, c ? itemDeQuemCanta(m, c) : itemDaMusica(m)]);
    setBusca('');
  }, [aoMudar]);
  // Voltou do cadastro feito daqui: a música nova já entra na lista.
  useFocusEffect(useCallback(() => {
    const nova = pegarRecemCadastrada(igrejaId);
    if (nova) adicionar(nova);
  }, [igrejaId, adicionar]));

  const tempo = textoTempo(tempoDoRepertorio(itens.map((i) => {
    const v = porId.get(i.musicaId)?.versoes.find((x) => x.id === i.versaoId);
    return v && comArranjo(v, i.arranjo);
  })));

  // Aparece onde a música estava, para quem tocou no ✕ sem querer.
  const desfazer = tirada && !itens.some((i) => i.musicaId === tirada.item.musicaId) && itens.length < MAXIMO_ITENS ? (
    <View style={estilos.linha}>
      <View style={{ flex: 1 }}><Texto suave>{tr('Você tirou {0}.', tirada.item.titulo)}</Texto></View>
      <Acao titulo={tr('Desfazer')} rotulo={tr('Pôr {0} de volta', tirada.item.titulo)} aoTocar={() => { aoMudar((v) => [...v.slice(0, tirada.n), tirada.item, ...v.slice(tirada.n)]); setTirada(null); }} />
    </View>
  ) : null;

  return (
    <>
      {itens.length === 0 && <Texto suave>{tr('Nenhuma música ainda.')}</Texto>}
      {itens.map((i, n) => {
        const musica = porId.get(i.musicaId);
        const versao = musica?.versoes.find((v) => v.id === i.versaoId);
        // Sem a data marcada: aqui ela quase sempre é a deste próprio culto.
        const troca = n > 0 ? passagem(itens[n - 1]!.tom, i.tom) : null;
        const uso = musica?.uso && textoUso({ ...musica.uso, proximaVez: null });
        return (
          <Fragment key={`${i.musicaId}-${n}`}>
            {tirada?.n === n && desfazer}
            <View style={estilos.item}>
              <View style={estilos.linha}>
                {itens.length > 2 ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={tr('{0}. Mudar o lugar de {1}', n + 1, i.titulo)} aria-expanded={movendo === i.musicaId} hitSlop={6}
                    onPress={() => setMovendo((m) => (m === i.musicaId ? null : i.musicaId))} style={estilos.lugar}>
                    <Text style={estilos.numero}>{n + 1}</Text>
                  </Pressable>
                ) : <Text style={estilos.ordem}>{n + 1}.</Text>}
                <View style={{ flex: 1 }}>
                  <Texto forte>{i.titulo}</Texto>
                  {versao && <Texto suave>{resumoVersao(versao)}</Texto>}
                  {uso && <Texto suave>{uso}</Texto>}
                  {troca && <Texto suave>{tr('De {0} para {1}: {2}', itens[n - 1]!.tom, i.tom, troca)}</Texto>}
                </View>
                <Redondo rotulo={tr('Subir {0}', i.titulo)} texto="↑" aoTocar={() => aoMudar((v) => mover(v, n, n - 1))} />
                <Redondo rotulo={tr('Descer {0}', i.titulo)} texto="↓" aoTocar={() => aoMudar((v) => mover(v, n, n + 1))} />
                <Redondo rotulo={tr('Tirar {0}', i.titulo)} texto="✕" alerta aoTocar={() => { setTirada({ item: i, n }); aoMudar((v) => v.filter((_, k) => k !== n)); }} />
              </View>
              {movendo === i.musicaId && itens.length > 2 && (
                <View style={{ gap: espaco.p }}>
                  <Texto suave>{tr('Levar {0} para qual lugar?', i.titulo)}</Texto>
                  <Fila>
                    {itens.map((_, k) => k !== n && (
                      <Redondo key={k} rotulo={tr('Levar {0} para o lugar {1}', i.titulo, k + 1)} texto={String(k + 1)} aoTocar={() => { aoMudar((v) => mover(v, n, k)); setMovendo(null); }} />
                    ))}
                  </Fila>
                </View>
              )}
              <View style={{ paddingLeft: 30, gap: espaco.p }}>
                {musica && musica.versoes.length > (i.versaoId ? 1 : 0) && (
                  <Pilulas opcoes={musica.versoes.map((v) => ({ valor: v.id, rotulo: v.nome }))} valor={i.versaoId}
                    aoEscolher={(id) => trocar(n, { versaoId: id, tom: tomSugerido(musica, musica.versoes.find((v) => v.id === id)!) || i.tom })} />
                )}
                <Fila>
                  <QuemCanta igrejaId={igrejaId} token={token} musicaId={i.musicaId} versaoId={i.versaoId} titulo={i.titulo} valor={i.cantaId} tom={i.tom} musica={musica}
                    aoMudar={(novo) => trocar(n, novo)} />
                  <SeletorTom compacto valor={i.tom} aoMudar={(tom) => trocar(n, { tom })} />
                  <Recado valor={i.recado} titulo={i.titulo} aoMudar={(recado) => trocar(n, { recado })} />
                  {versao && <Arranjo key={versao.id} valor={i.arranjo} versao={versao} musicaId={i.musicaId} titulo={i.titulo} igrejaId={igrejaId} token={token} aoMudar={(arranjo) => trocar(n, { arranjo })} />}
                  {musica && <Acao titulo={trocando === i.musicaId ? tr('Deixar esta') : tr('Trocar')} rotulo={trocando === i.musicaId ? tr('Deixar {0}', i.titulo) : tr('Trocar {0} por outra parecida', i.titulo)} aoTocar={() => setTrocando((t) => (t === i.musicaId ? null : i.musicaId))} />}
                </Fila>
                {musica && trocando === i.musicaId && (
                  <Parecidas sai={musica} n={n} itens={itens} vozes={vozes} musicas={musicas.data?.itens ?? NENHUMA}
                    aoEscolher={(novo) => { trocar(n, novo); setTrocando(null); }} />
                )}
              </View>
            </View>
          </Fragment>
        );
      })}
      {tirada && tirada.n >= itens.length && desfazer}

      {tempo && <Texto forte>{tempo}</Texto>}
      {itens.length > 1 && <AjustarLista itens={itens} aoMudar={aoMudar} />}

      <Rotulo>{tr('Adicionar música')}</Rotulo>
      {itens.length < MAXIMO_ITENS && !colando && musicas.data && <Fila><Acao titulo={tr('Colar a lista do grupo')} aoTocar={() => setColando(true)} /></Fila>}
      {colando && (
        <ColarRepertorio musicas={musicas.data?.itens ?? NENHUMA} naLista={itens.map((i) => i.musicaId)} cabem={MAXIMO_ITENS - itens.length} igrejaId={igrejaId} token={token} aoFechar={() => setColando(false)}
          aoColar={(coladas) => { aoMudar((l) => [...l, ...coladas.map(itemColado)]); setColando(false); }} />
      )}
      <Campo value={busca} onChangeText={setBusca} placeholder={tr('Nome, autor ou pedaço da letra…')} autoCorrect={false} />
      {!busca && pedidas.length + esquecidas.length + temas.length > 0 && (
        <Pilulas valor={grupo} aoEscolher={(g) => { setGrupo(g === grupo ? null : g); setQuantas(PAGINA); }}
          opcoes={[
            ...(pedidas.length > 0 ? [{ valor: 'sugeridas' as const, rotulo: tr('Sugeridas pela banda ({0})', pedidas.length) }] : []),
            ...(esquecidas.length > 0 ? [{ valor: 'esquecidas' as const, rotulo: tr('Faz tempo que não toca') }] : []),
            ...(temas.length > 0 ? [{ valor: 'momento' as const, rotulo: tr('Por momento') }] : []),
          ]} />
      )}
      {!busca && grupo === 'momento' && (
        <Pilulas opcoes={temas.map((t) => ({ valor: t as string, rotulo: NOME_TEMA[t] }))} valor={tema} aoEscolher={(t) => { setTema(t === tema ? null : t); setQuantas(PAGINA); }} />
      )}
      {!busca && andamentos.length > 0 && (
        <Pilulas opcoes={andamentos} valor={andamento} aoEscolher={(a) => { setAndamento(a === andamento ? null : a); setQuantas(PAGINA); }} />
      )}
      {!busca && comMusicas.length > 0 && (
        <Pilulas opcoes={comMusicas.map((v) => ({ valor: v.id, rotulo: tr('{0} canta ({1})', v.nome, v.quantas) }))} valor={vozId} aoEscolher={(v) => { setVozId(v === vozId ? null : v); setQuantas(PAGINA); }} />
      )}
      {!busca && ultimoTom !== '' && (
        <Declaracao valor={combina} aoMudar={(v) => { setCombina(v); setQuantas(PAGINA); }}>{tr('Só as que combinam com {0}, o tom da última', ultimoTom)}</Declaracao>
      )}
      {musicas.isError && <Aviso>{tr('Não consegui carregar as músicas.')}</Aviso>}
      {itens.length < MAXIMO_ITENS && encontradas.map((m) => (
        <Pressable key={m.id} onPress={() => adicionar(m, voz && !busca ? cantor(voz) : null)} style={estilos.resultado} accessibilityRole="button" accessibilityLabel={tr('Adicionar {0}', m.titulo)}>
          <Text style={estilos.textoResultado}>{`+  ${m.titulo}`}</Text>
          {m.situacao && <Texto suave>{NOME_SITUACAO[m.situacao]}</Texto>}
          {voz && !busca ? <Texto suave>{textoDeQuemCanta(m, cantor(voz))}</Texto>
            : versaoPrincipal(m) ? <Texto suave>{resumoVersao(versaoPrincipal(m)!)}</Texto> : textoHinario(m) && <Texto suave>{textoHinario(m)}</Texto>}
          {textoUso(m.uso) && <Texto suave>{textoUso(m.uso)}</Texto>}
          {m.sugestao && <Texto suave>{textoSugestao(m.sugestao)}</Texto>}
        </Pressable>
      ))}
      {itens.length < MAXIMO_ITENS && pelaLetra.map(({ musica, trecho }) => (
        <Pressable key={musica.id} onPress={() => adicionar(musica)} style={estilos.resultado} accessibilityRole="button" accessibilityLabel={tr('Adicionar {0}', musica.titulo)}>
          <Text style={estilos.textoResultado}>{`+  ${musica.titulo}`}</Text>
          <Texto suave>{tr('Na letra: “{0}”', trecho)}</Texto>
        </Pressable>
      ))}
      {!busca && possiveis.length > quantas && itens.length < MAXIMO_ITENS && <Fila><Acao titulo={tr('Mostrar mais ({0})', possiveis.length - quantas)} rotulo={tr('Mostrar mais músicas')} aoTocar={() => setQuantas((q) => q + 10)} /></Fila>}
      {musicas.data && encontradas.length + pelaLetra.length === 0 && <Texto suave>{busca ? (letra.procurando ? tr('Procurando nas letras…') : tr('Nada com essa busca.')) : (tema && grupo === 'momento') || combina || andamento || voz ? tr('Nenhuma com esse filtro.') : tr('Não há outras músicas no catálogo.')}</Texto>}
      <Acao titulo={busca.trim() && encontradas.length + pelaLetra.length === 0 && !letra.procurando ? tr('Cadastrar "{0}"', busca.trim()) : tr('Não achou? Cadastrar música')} aoTocar={() => router.push({ pathname: '/musica-nova', params: { igrejaId, titulo: busca, repertorio: '1' } })} />
    </>
  );
}

/** Músicas da igreja que cabem no lugar desta. O recado sai junto com ela: era sobre a outra música. */
function Parecidas({ sai, n, itens, vozes, musicas, aoEscolher }: { sai: Musica; n: number; itens: ItemRascunho[]; vozes: Voz[]; musicas: Musica[]; aoEscolher: (i: ItemRascunho) => void }) {
  const [data] = useState(() => new Date());
  const cantaId = itens[n]?.cantaId ?? null;
  const canta = useMemo((): Cantor | null => {
    const voz = vozes.find((v) => v.id === cantaId);
    // Fora da escala, só o histórico diz o que a pessoa canta.
    return voz ? cantor(voz) : cantaId ? { id: cantaId, nome: '' } : null;
  }, [vozes, cantaId]);
  const opcoes = useMemo(() => parecidas(sai, musicas, {
    antes: itens[n - 1]?.tom || null, depois: itens[n + 1]?.tom || null, naLista: itens.map((i) => i.musicaId), canta, data,
  }), [sai, n, itens, canta, musicas, data]);
  if (opcoes.length === 0) return <Texto suave>{tr('Não achei outra parecida. O app compara o momento do culto e o andamento: vale completar esses dados nas músicas.')}</Texto>;
  return (
    <>
      {opcoes.map(({ musica, motivo, fica }) => (
        <Pressable key={musica.id} style={estilos.resultado} accessibilityRole="button" accessibilityLabel={tr('Pôr {0} no lugar de {1}', musica.titulo, sai.titulo)}
          onPress={() => aoEscolher(canta && fica ? itemDeQuemCanta(musica, canta) : itemDaMusica(musica))}>
          <Text style={estilos.textoResultado}>{musica.titulo}</Text>
          <Texto suave>{motivo}</Texto>
          {textoUso(musica.uso) && <Texto suave>{textoUso(musica.uso)}</Texto>}
        </Pressable>
      ))}
    </>
  );
}

/** Mexe em todas as músicas de uma vez. Dá para desfazer até a próxima mudança na lista. */
function AjustarLista({ itens, aoMudar }: { itens: ItemRascunho[]; aoMudar: (f: (v: ItemRascunho[]) => ItemRascunho[]) => void }) {
  const [aberto, setAberto] = useState(false);
  const [feito, setFeito] = useState<{ antes: ItemRascunho[]; depois: ItemRascunho[] } | null>(null);
  const comTom = itens.some((i) => moverTom(i.tom, 1) !== i.tom);
  const aproximada = useMemo(() => (aberto ? aproximarTons(itens) : null), [aberto, itens]);
  if (!comTom) return null;
  if (!aberto) return <Fila><Acao titulo={tr('Ajustar a lista toda')} aoTocar={() => setAberto(true)} /></Fila>;
  const aplicar = (depois: ItemRascunho[]) => { setFeito({ antes: itens, depois }); aoMudar(() => depois); };
  const mover = (n: number) => aplicar(itens.map((i) => ({ ...i, tom: moverTom(i.tom, n) })));
  return (
    <View style={{ gap: espaco.p }}>
      <Fila>
        <Acao titulo={tr('Tudo meio tom abaixo')} aoTocar={() => mover(-1)} />
        <Acao titulo={tr('Tudo meio tom acima')} aoTocar={() => mover(1)} />
        {aproximada && <Acao titulo={tr('Aproximar os tons')} aoTocar={() => aplicar(aproximada)} />}
        {feito?.depois === itens && <Acao titulo={tr('Desfazer')} rotulo={tr('Desfazer o ajuste da lista')} aoTocar={() => { setFeito(null); aoMudar(() => feito.antes); }} />}
        <Acao titulo={tr('Fechar')} rotulo={tr('Fechar os ajustes da lista')} aoTocar={() => setAberto(false)} />
      </Fila>
      {aproximada && <Texto suave>{tr('Aproximar os tons troca a ordem das músicas do meio, para uma passar para a outra mais fácil. A primeira e a última ficam no lugar.')}</Texto>}
    </View>
  );
}

/** Combinado desta música só neste repertório. O que vale sempre fica nas observações da versão. */
function Recado({ valor, titulo, aoMudar }: { valor: string; titulo: string; aoMudar: (t: string) => void }) {
  const [aberto, setAberto] = useState(false);
  if (!valor && !aberto) return <Acao titulo={tr('Recado')} rotulo={tr('Recado para a banda ({0})', titulo)} aoTocar={() => setAberto(true)} />;
  return (
    <View style={{ width: '100%', gap: espaco.p }}>
      <Campo value={valor} onChangeText={aoMudar} onFocus={() => setAberto(true)} autoFocus={aberto && !valor} maxLength={MAXIMO_RECADO_MUSICA}
        placeholder={tr('Começa só com voz, emenda na próxima…')} accessibilityLabel={tr('Recado para a banda ({0})', titulo)} />
      {aberto && (
        <Fila>
          {COMBINADOS.map((c) => {
            const tem = temCombinado(valor, c);
            return <Acao key={c} titulo={tem ? `✓ ${c}` : c} rotulo={tr('{0} no recado: {1}', tem ? tr('Tirar') : tr('Pôr'), c)} aoTocar={() => aoMudar(alternarCombinado(valor, c, MAXIMO_RECADO_MUSICA))} />;
          })}
          <Acao titulo={tr('Fechar')} rotulo={tr('Fechar os combinados de {0}', titulo)} aoTocar={() => setAberto(false)} />
        </Fila>
      )}
    </View>
  );
}

/** Repertório do culto: do zero, de um pronto ou de um culto passado. */
export function Repertorio({ culto, igrejaId, token, lider = true }: { culto: Culto; igrejaId: string; token: string; lider?: boolean }) {
  const cliente = useQueryClient();
  const router = useRouter();
  const [escolhendo, setEscolhendo] = useState(false);
  const [quantos, setQuantos] = useState(5);
  const [buscaPronto, setBuscaPronto] = useState('');
  const [sugerindo, setSugerindo] = useState(false);
  const [nomePronto, setNomePronto] = useState<string | null>(null);
  const prontos = useQuery({ queryKey: ['repertorios', igrejaId], queryFn: () => api.repertorios(token, igrejaId) });
  const opcoes = (prontos.data?.itens ?? []).filter((r) => r.cultoId !== culto.id && r.itens.length > 0);
  const achados = filtrarRepertorios(opcoes, buscaPronto);

  // Começa com o que já está salvo, ou com a lista que a pessoa deixou aberta. Compara o conteúdo: recarregar a tela não apaga o que ainda não foi salvo.
  const salvo = JSON.stringify(paraRascunho(culto.repertorio));
  const [retomada, setRetomada] = useState(() => retomarAberta(culto.id, salvo));
  const [itens, setItens] = useState<ItemRascunho[]>(() => retomada ?? (JSON.parse(salvo) as ItemRascunho[]));
  const [base, setBase] = useState(salvo);
  if (base !== salvo) {
    setBase(salvo);
    setItens(JSON.parse(salvo) as ItemRascunho[]);
    setRetomada(null);
  }
  const mudou = JSON.stringify(paraEnviar(itens)) !== JSON.stringify(paraEnviar(JSON.parse(salvo) as ItemRascunho[]));
  useEffect(() => { if (mudou) guardarAberta(culto.id, salvo, itens); else fecharAberta(culto.id); }, [mudou, culto.id, salvo, itens]);

  const cultos = useQuery({ queryKey: ['cultos', igrejaId], queryFn: () => api.cultos(token, igrejaId) });
  const musicas = useQuery({ queryKey: ['musicas-igreja', igrejaId], queryFn: () => api.musicasDaIgreja(token, igrejaId) });
  const porId = useMemo(() => new Map((musicas.data?.itens ?? []).map((m) => [m.id, m])), [musicas.data]);
  const atencao = useMemo(() => conferirLista(itens, porId, culto, cultos.data?.itens ?? []), [itens, porId, culto, cultos.data]);
  const vozes = useMemo(() => vozesDaEscala(culto.escala), [culto.escala]);
  const [divididas, setDivididas] = useState<{ antes: ItemRascunho[]; depois: ItemRascunho[] } | null>(null);
  const dividir = () => {
    const depois = dividirVozes(itens, porId, vozes);
    setDivididas({ antes: itens, depois });
    setItens(depois);
  };
  const preparado = culto.tipo === 'ensaio' ? cultoDoEnsaio(culto, cultos.data?.itens ?? []) : null;
  const trazer = preparado && !mesmasMusicas(itens, preparado.repertorio) ? preparado : null;

  const salvar = useMutation({
    mutationFn: () => api.definirRepertorio(token, igrejaId, culto.id, paraEnviar(itens)),
    onSuccess: () => {
      void cliente.invalidateQueries({ queryKey: ['repertorios', igrejaId] });
      // A última vez e a próxima de cada música vêm dos repertórios.
      void cliente.invalidateQueries({ queryKey: ['musicas-igreja', igrejaId] });
      void cliente.invalidateQueries({ queryKey: ['musica', igrejaId] });
      void cliente.invalidateQueries({ queryKey: ['minhas-ministracoes', igrejaId] });
      void cliente.invalidateQueries({ queryKey: ['letras-culto', igrejaId] });
      return cliente.invalidateQueries({ queryKey: ['cultos', igrejaId] });
    },
  });
  const guardarPronto = useMutation({
    mutationFn: () => api.salvarRepertorio(token, igrejaId, { nome: nomePronto!.trim(), itens: paraEnviar(itens) }),
    onSuccess: () => { setNomePronto(null); return cliente.invalidateQueries({ queryKey: ['repertorios', igrejaId] }); },
  });

  return (
    <Cartao titulo={tr('Repertório')}>
      {retomada && mudou && (
        <>
          <Texto>{tr('Esta é a lista que você deixou sem salvar.')}</Texto>
          <Fila><Acao titulo={tr('Voltar para a lista salva')} aoTocar={() => { setItens(JSON.parse(salvo) as ItemRascunho[]); setRetomada(null); }} /></Fila>
        </>
      )}
      <Fila>
        {opcoes.length > 0 && <Acao titulo={escolhendo ? tr('Fechar a lista') : tr('Pegar um pronto')} aoTocar={() => setEscolhendo((e) => !e)} />}
        {culto.tipo !== 'ensaio' && <Acao titulo={sugerindo ? tr('Fechar a sugestão') : tr('Sugerir as músicas')} aoTocar={() => setSugerindo((s) => !s)} />}
      </Fila>
      {trazer && (
        <>
          {itens.length > 0 && <Texto suave>{tr('A lista está diferente da que vai ser tocada em {0}.', dataBonita(trazer.data))}</Texto>}
          <Botao secundario titulo={tr('Trazer as músicas de {0}', dataBonita(trazer.data))} onPress={() => setItens(paraRascunho(trazer.repertorio))} />
        </>
      )}
      {escolhendo && (
        <>
          <Texto suave>{itens.length ? tr('O escolhido entra no lugar da lista atual. Só vale depois de salvar.') : tr('Escolha e ajuste como quiser.')}</Texto>
          {opcoes.length > POUCOS_REPERTORIOS && (
            <Campo value={buscaPronto} onChangeText={(t) => { setBuscaPronto(t); setQuantos(5); }} placeholder={tr('Procurar por música, nome ou data…')} accessibilityLabel={tr('Procurar nos repertórios')} autoCorrect={false} />
          )}
          {achados.length === 0 && <Texto suave>{tr('Nenhum repertório com essa busca.')}</Texto>}
          {achados.slice(0, quantos).map((r) => (
            <Pressable key={r.id} accessibilityRole="button" style={estilos.resultado}
              onPress={() => { setItens(paraRascunho(r.itens)); setEscolhendo(false); }}>
              <Text style={estilos.textoResultado}>{r.cultoData ? tr('Culto de {0}', dataBonita(r.cultoData)) : r.nome}</Text>
              <Texto suave>{r.itens.map((i) => i.titulo).join(', ')}</Texto>
            </Pressable>
          ))}
          {achados.length > quantos && <Fila><Acao titulo={tr('Mostrar mais ({0})', achados.length - quantos)} rotulo={tr('Mostrar mais repertórios')} aoTocar={() => setQuantos((q) => q + 10)} /></Fila>}
        </>
      )}

      {sugerindo && (
        <PainelSugerir data={culto.data} igrejaId={igrejaId} token={token} naLista={itens.map((i) => i.musicaId)}
          aoSugerir={(tirar, por) => setItens((v) => [...v.filter((i) => !tirar.includes(i.musicaId)), ...por.map(itemDaMusica)])} />
      )}

      <EditorItens itens={itens} aoMudar={setItens} igrejaId={igrejaId} token={token} vozes={vozes} />

      {divididas?.depois === itens ? (
        <>
          <Texto suave>{tr('Músicas divididas entre quem canta. Quem já cantou uma, ou tem versão com o seu nome, ficou com ela no seu tom.')}</Texto>
          <Fila><Acao titulo={tr('Desfazer a divisão')} aoTocar={() => { setItens(divididas.antes); setDivididas(null); }} /></Fila>
        </>
      ) : musicas.data && vozes.length > 0 && itens.some((i) => !i.cantaId) && (
        <Fila><Acao titulo={vozes.length === 1 ? tr('{0} canta as que faltam', vozes[0]!.nome) : tr('Dividir entre {0} e {1}', vozes.slice(0, -1).map((v) => v.nome).join(', '), vozes[vozes.length - 1]!.nome)} aoTocar={dividir} /></Fila>
      )}

      {atencao.length > 0 && (
        <View style={estilos.atencao}>
          <Texto forte>{tr('Vale conferir')}</Texto>
          {atencao.map((t) => <Texto key={t} suave>{t}</Texto>)}
        </View>
      )}
      {salvar.isError && <Aviso>{salvar.error.message}</Aviso>}
      {mudou && <Aviso>{tr('Há mudanças que ainda não foram salvas.')}</Aviso>}
      {salvar.isSuccess && !mudou && <Texto suave>{tr('Repertório salvo.')}</Texto>}
      <Botao titulo={tr('Salvar repertório')} onPress={() => salvar.mutate()} carregando={salvar.isPending} desabilitado={!mudou} />
      {!mudou && itens.length > 0 && (
        <View style={estilos.atalhos}>
          <Acao titulo={tr('Ver como a banda ensaia')} aoTocar={() => router.push({ pathname: '/ensaio/[id]', params: { id: culto.id, igrejaId } })} />
          <Acao titulo={tr('Abrir o telão')} aoTocar={() => router.push({ pathname: '/telao/[id]', params: { id: culto.id, igrejaId } })} />
        </View>
      )}

      {!mudou && itens.length > 0 && <AvisarBanda culto={culto} igrejaId={igrejaId} token={token} />}
      {lider && !mudou && itens.length > 0 && <MandarAoConvidado culto={culto} igrejaId={igrejaId} token={token} />}

      {lider && itens.length > 0 && nomePronto === null && <Acao titulo={tr('Guardar esta lista como pronta')} aoTocar={() => setNomePronto('')} />}
      {nomePronto !== null && (
        <>
          <Campo value={nomePronto} onChangeText={setNomePronto} placeholder={tr('Nome: Ceia, Domingo à noite…')} maxLength={80} />
          {guardarPronto.isError && <Aviso>{guardarPronto.error.message}</Aviso>}
          <Botao secundario titulo={tr('Guardar como pronta')} onPress={() => guardarPronto.mutate()} carregando={guardarPronto.isPending}
            desabilitado={nomePronto.trim().length < 2} />
        </>
      )}
      {guardarPronto.isSuccess && nomePronto === null && <Texto suave>{tr('Lista guardada nos repertórios prontos.')}</Texto>}
    </Cartao>
  );
}

/** E-mail para a escala com o repertório salvo. Só sai quando a liderança ou quem ministra toca. */
function AvisarBanda({ culto, igrejaId, token }: { culto: Culto; igrejaId: string; token: string }) {
  const avisar = useMutation({ mutationFn: () => api.avisarRepertorio(token, igrejaId, culto.id) });
  if (new Date(culto.data) <= new Date() || !culto.escala.some((e) => !e.rascunho && e.confirmacao !== 'recusado')) return null;
  const r = avisar.data;
  if (r) {
    return (
      <Texto>{(r.avisados === 0 ? tr('Ninguém da escala recebe e-mail.') : tr('✓ {0} o repertório por e-mail.', r.avisados === 1 ? tr('1 pessoa vai receber') : tr('{0} pessoas vão receber', r.avisados)))
        + (r.semEmail.length ? tr(' Sem e-mail: {0}. Vale mandar no WhatsApp.', r.semEmail.join(', ')) : '')}</Texto>
    );
  }
  return (
    <>
      <Botao secundario titulo={tr('Avisar a banda por e-mail')} onPress={() => avisar.mutate()} carregando={avisar.isPending} />
      {avisar.isError && <Aviso>{avisar.error.message}</Aviso>}
    </>
  );
}

/** WhatsApp do músico de fora com o link da página do repertório, que abre sem conta. */
function MandarAoConvidado({ culto, igrejaId, token }: { culto: Culto; igrejaId: string; token: string }) {
  // A mesma pessoa em duas funções aparece uma vez só.
  const convidados = [...new Map(culto.escala.filter((e) => e.convidado && !e.rascunho && e.confirmacao !== 'recusado').map((e) => [e.nome, e])).values()];
  // O link vem antes do toque: buscar depois faria o navegador barrar a janela do WhatsApp.
  const link = useQuery({
    queryKey: ['link-convidado', igrejaId, culto.id, culto.data], queryFn: () => api.linkConvidado(token, igrejaId, culto.id),
    enabled: convidados.length > 0 && new Date(culto.data) > new Date(),
  });
  const url = link.data?.url;
  if (!url || new Date(culto.data) <= new Date()) return null;
  return (
    <>
      {convidados.map((e) => {
        const texto = tr('Oi, {0}! Este é o repertório de {1}, com tom, versão e links para ouvir. Abre sem precisar de conta: {2}', e.nome.split(' ')[0], dataBonita(culto.data), url);
        return (
          <Acao key={e.id} titulo={tr('WhatsApp: repertório para {0}', e.nome)}
            aoTocar={() => void Linking.openURL((e.contato && linkWhatsapp(e.contato, texto)) || linkWhatsappGrupo(texto))} />
        );
      })}
    </>
  );
}

const estilos = StyleSheet.create({
  lida: { flexDirection: 'row', alignItems: 'center', gap: espaco.p + 2, minHeight: 44 },
  tomLido: { minWidth: 40, height: 32, paddingHorizontal: 6, borderRadius: 10, backgroundColor: cores.primariaClara, alignItems: 'center', justifyContent: 'center' },
  textoTomLido: { fontFamily: fontes.textoForte, color: cores.primariaTexto, fontSize: 14 },
  setaLida: { fontFamily: fontes.titulo, fontSize: 20, color: cores.textoSuave },
  atalhos: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p },
  item: { gap: 6, paddingBottom: espaco.p, borderBottomWidth: 1, borderBottomColor: cores.linha },
  lugar: { width: 30, height: 30, borderRadius: 15, backgroundColor: cores.primariaFundo, alignItems: 'center', justifyContent: 'center' },
  numero: { fontFamily: fontes.titulo, color: cores.primariaTexto },
  ordem: { width: 22, fontFamily: fontes.titulo, color: cores.textoSuave },
  atencao: { gap: 4, padding: espaco.p + 4, borderRadius: 14, borderWidth: 2, borderColor: cores.campoBorda },
  resultado: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 14, backgroundColor: cores.primariaFundo, gap: 2 },
  textoResultado: { fontFamily: fontes.textoForte, color: cores.primariaTexto, fontSize: 15 },
});

/** Repertório só para ler: quem não é da liderança nem ministra neste encontro. */
export function RepertorioLido({ culto, igrejaId }: { culto: Culto; igrejaId: string }) {
  return (
    <Cartao titulo={tr('Repertório')}>
      {culto.repertorio.length === 0
        ? <Texto suave>{tr('Ainda não tem músicas. Quem monta é a liderança ou quem ministra.')}</Texto>
        : culto.repertorio.map((m) => <LinhaLida key={`${m.ordem}-${m.musicaId}`} item={m} igrejaId={igrejaId} />)}
    </Cartao>
  );
}

/** Tocar abre a música: o tom sai daqui e pousa na página dela. */
function LinhaLida({ item: m, igrejaId }: { item: ItemRepertorio; igrejaId: string }) {
  const router = useRouter();
  const voo = useVoo(`musica:${m.musicaId}`);
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={tr('Abrir {0}', m.titulo)} style={({ pressed }) => [estilos.lida, pressed && { opacity: 0.7 }]}
      onPress={() => voo.ir(() => router.push({ pathname: '/musica/[id]', params: { id: m.musicaId, igrejaId } }))}>
      <View ref={voo.ref} style={estilos.tomLido}><Text style={estilos.textoTomLido}>{m.tom ?? m.versao?.tom ?? '–'}</Text></View>
      <View style={{ flex: 1 }}>
        <Texto>{m.titulo}</Texto>
        {m.recado && <Texto suave>{m.recado}</Texto>}
      </View>
      <Text style={estilos.setaLida}>›</Text>
    </Pressable>
  );
}
