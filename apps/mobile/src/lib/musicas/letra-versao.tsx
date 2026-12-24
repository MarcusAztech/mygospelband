import { tr } from '@/lib/idioma';
import type { Letra, LetraAnterior, Musica, VersaoMusica } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { api } from '../api';
import { Botao, Campo } from '../campos';
import { Texto } from '../componentes';
import { dataBonita } from '../datas';
import { SeletorTom } from '../seletor-tom';
import { cores, espaco } from '../tema';
import { baixar } from '../baixar';
import { escolherArquivo, temArquivos } from './arquivo-partitura';
import { buscarLetra } from './buscar-letra';
import { Acao, Aviso, Fila, paraVersao, rascunhoDaVersao, Rotulo } from './campos-musica';
import { ehChordPro, gravarChordPro, lerArquivoDeCifra, lerChordPro, nomeDeArquivo, TAMANHO_MAXIMO_CIFRA } from './chordpro';
import { guardarNaAba, lerDaAba, tirarDaAba } from './guardar-na-aba';
import { FolhaLetra } from './folha-letra';
import { mapaDaCifra, mapaEscrito } from './mapa-da-cifra';
import { outroTom, tomDaCifra } from './tom-da-cifra';
import { CamposOrigem, origemPronta, textoDaOrigem, type Origem } from './origem';

const EXEMPLO = tr('[Verso]\nG         D/F#\nEscreva a letra aqui\nEm        C\ne os acordes em cima\n\n[Refrão]\n[G]Ou entre col[D]chetes');

/** Oferece o mapa pronto pelas partes da cifra. Só aparece enquanto a versão não tem mapa, para não mexer no que a banda já montou. */
function MapaPelaCifra({ versao, musicaId, igrejaId, token, conteudo, aoGuardar }: Pick<Props, 'versao' | 'musicaId' | 'igrejaId' | 'token'> & { conteudo: string; aoGuardar: (m: Musica) => void }) {
  const { mapa, fora } = useMemo(() => mapaDaCifra(conteudo), [conteudo]);
  const salvar = useMutation({
    mutationFn: () => api.salvarVersao(token, igrejaId, musicaId, { ...paraVersao(rascunhoDaVersao(versao))!, mapa }, versao.id), onSuccess: aoGuardar,
  });
  if (versao.mapa.length > 0 || !versao.daIgreja || mapa.length < 2) return null;
  return (
    <View style={{ gap: espaco.p }}>
      <Rotulo>{tr('Mapa da canção pela cifra')}</Rotulo>
      <Texto>{mapaEscrito(mapa)}</Texto>
      <Texto suave>{tr('{0}Dá para ajustar depois, em Editar.', fora.length > 0 ? tr('Ficou de fora: {0}. ', fora.join(', ')) : '')}</Texto>
      {salvar.isError && <Aviso>{salvar.error.message}</Aviso>}
      <Acao titulo={salvar.isPending ? tr('Guardando…') : tr('Usar este mapa')} aoTocar={() => { if (!salvar.isPending) salvar.mutate(); }} />
    </View>
  );
}

/** Letra já escrita em outra versão da mesma música: só preenche o editor, quem salva confere e declara de novo. */
function DeOutraVersao({ versao, outras, musicaId, igrejaId, token, aoUsar }: Pick<Props, 'versao' | 'outras' | 'musicaId' | 'igrejaId' | 'token'> & { aoUsar: (l: Letra, nome: string) => void }) {
  const letras = useQuery({
    queryKey: ['letras-das-outras', igrejaId, versao.id, outras.map((v) => v.id)], enabled: outras.length > 0, gcTime: 0,
    queryFn: () => Promise.all(outras.slice(0, 5).map(async (v) => ({ nome: v.nome, letra: await buscarLetra(token, igrejaId, musicaId, v.id) }))),
  });
  const prontas = (letras.data ?? []).flatMap(({ nome, letra }) => (letra?.conteudo && !letra.retirada ? [{ nome, letra }] : []));
  return prontas.map(({ nome, letra }) => <Acao key={letra.versaoId} titulo={tr('Aproveitar a letra de {0}', nome)} aoTocar={() => aoUsar(letra, nome)} />);
}

interface Props { outras: VersaoMusica[]; versao: VersaoMusica; musicaId: string; titulo: string; autores: string[]; igrejaId: string; token: string; lider: boolean; aoGuardarMusica: (m: Musica) => void }

/** Como a letra estava antes de cada mudança. Usar um texto só abre o editor com ele: vale depois de salvar. */
function Anteriores({ versao, musicaId, igrejaId, token, aoUsar }: Pick<Props, 'versao' | 'musicaId' | 'igrejaId' | 'token'> & { aoUsar: (a: LetraAnterior) => void }) {
  const [vendo, setVendo] = useState<string | null>(null);
  const lista = useQuery({ queryKey: ['letra-anteriores', igrejaId, versao.id], queryFn: () => api.letrasAnteriores(token, igrejaId, musicaId, versao.id) });
  if (lista.isPending) return <ActivityIndicator color={cores.primaria} />;
  if (lista.isError) return <Aviso>{lista.error.message}</Aviso>;
  if (lista.data.itens.length === 0) return <Texto suave>{tr('Esta letra ainda não foi mudada.')}</Texto>;
  return (
    <View style={{ gap: espaco.p }}>
      <Rotulo>{tr('Como estava antes')}</Rotulo>
      {lista.data.itens.map((a) => {
        const quando = dataBonita(a.salvaEm);
        return (
          <View key={a.id} style={{ gap: espaco.p }}>
            <Acao titulo={tr('{0}: salva {1}{2}', vendo === a.id ? tr('Fechar') : tr('Ver'), quando, a.por ? tr(', por {0}', a.por) : '')} aoTocar={() => setVendo((v) => (v === a.id ? null : a.id))} />
            {vendo === a.id && (
              <>
                <FolhaLetra letra={a} tom={a.tom} />
                <Acao titulo={tr('Voltar para este texto')} aoTocar={() => aoUsar(a)} />
              </>
            )}
          </View>
        );
      })}
      <Texto suave>{tr('O app guarda as 10 últimas mudanças.')}</Texto>
    </View>
  );
}

/** Letra com cifra da versão: abre, escreve, confere e salva. Só a igreja vê. */
export function LetraDaVersao(props: Props) {
  const { versao, musicaId, titulo, autores, igrejaId, token, lider } = props;
  const cliente = useQueryClient();
  const router = useRouter();
  const chave = ['letra', igrejaId, versao.id];
  // Quem estava escrevendo, ou veio de "Ouvir uma gravação" com o rascunho pronto, já encontra o editor aberto.
  const [comRascunho] = useState(() => lerDaAba(`letra.${versao.id}`) !== null);
  const [aberta, setAberta] = useState(comRascunho);
  const [editando, setEditando] = useState(comRascunho);
  const [certeza, setCerteza] = useState(false);
  const [anteriores, setAnteriores] = useState(false);
  const [voltar, setVoltar] = useState<LetraAnterior | null>(null);
  const letra = useQuery({
    queryKey: chave, enabled: aberta,
    // Sem letra ainda é o convite para escrever.
    queryFn: () => buscarLetra(token, igrejaId, musicaId, versao.id),
  });
  const guardar = (l: Letra | null) => {
    cliente.setQueryData(chave, l);
    void cliente.invalidateQueries({ queryKey: ['letras-culto', igrejaId] });
    void cliente.invalidateQueries({ queryKey: ['versoes-com-letra', igrejaId] });
    void cliente.invalidateQueries({ queryKey: ['letra-anteriores', igrejaId, versao.id] });
    setEditando(false);
    setCerteza(false);
    setAnteriores(false);
    setVoltar(null);
  };
  const apagar = useMutation({ mutationFn: () => api.apagarLetra(token, igrejaId, musicaId, versao.id), onSuccess: () => guardar(null) });

  if (!aberta) return <Fila><Acao titulo={tr('Letra e cifra')} aoTocar={() => setAberta(true)} /></Fila>;
  if (letra.isPending) return <ActivityIndicator color={cores.primaria} />;
  if (letra.isError) return <Aviso>{letra.error.message}</Aviso>;
  const l = letra.data;
  if (l?.retirada) return <Aviso>{tr('Esta letra saiu a pedido de quem tem o direito. Motivo: {0}', l.retirada.motivo)}</Aviso>;
  if (editando || !l) return <EditorLetra {...props} letra={l} anterior={voltar} aoSalvar={guardar} fechar={() => { setVoltar(null); if (l) setEditando(false); else setAberta(false); }} />;
  const baixarCifra = () => baixar(gravarChordPro({
    titulo, autores, interprete: versao.interprete, conteudo: l.conteudo ?? '', tom: l.tom, bpm: versao.bpm, compasso: versao.compasso,
  }), `${nomeDeArquivo(titulo)}.cho`, 'text/plain');
  return (
    <View style={{ gap: espaco.p }}>
      <FolhaLetra letra={l} tom={versao.tom} />
      <Texto suave>{textoDaOrigem(l.origem, l.detalheOrigem)}</Texto>
      <MapaPelaCifra versao={versao} musicaId={musicaId} igrejaId={igrejaId} token={token} conteudo={l.conteudo ?? ''} aoGuardar={props.aoGuardarMusica} />
      {apagar.isError && <Aviso>{apagar.error.message}</Aviso>}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p }}>
        <Acao titulo={tr('Abrir em tela cheia')} aoTocar={() => router.push({ pathname: '/tocar', params: { igrejaId, musica: musicaId, versao: versao.id } })} />
        <Acao titulo={tr('Editar letra')} aoTocar={() => setEditando(true)} />
        <Acao titulo={anteriores ? tr('Fechar as anteriores') : tr('Como estava antes')} aoTocar={() => setAnteriores((a) => !a)} />
        {temArquivos && <Acao titulo={tr('Baixar em ChordPro')} aoTocar={baixarCifra} />}
        {lider && <Acao alerta titulo={certeza ? tr('Toque de novo para apagar') : tr('Apagar letra')} aoTocar={() => (certeza ? apagar.mutate() : setCerteza(true))} />}
        <Acao titulo={tr('Fechar letra')} aoTocar={() => setAberta(false)} />
      </View>
      {anteriores && <Anteriores versao={versao} musicaId={musicaId} igrejaId={igrejaId} token={token} aoUsar={(a) => { setVoltar(a); setEditando(true); }} />}
    </View>
  );
}

function EditorLetra({ versao, outras, musicaId, igrejaId, token, letra, anterior, aoSalvar, fechar }: Props & { letra: Letra | null; anterior: LetraAnterior | null; aoSalvar: (l: Letra) => void; fechar: () => void }) {
  const router = useRouter();
  // Saiu no meio da escrita: continua de onde parou, se a letra salva ainda é a mesma. Voltar a um texto antigo é outra escolha.
  const chave = `letra.${versao.id}`;
  const salva = letra?.conteudo ?? '';
  const [aberta] = useState(() => {
    const a = anterior ? null : lerDaAba<{ salva: string; conteudo: string; tom: string; origem: Origem }>(chave);
    return a?.salva === salva ? a : null;
  });
  const [conteudo, setConteudo] = useState(aberta?.conteudo ?? anterior?.conteudo ?? salva);
  const [tom, setTom] = useState(aberta?.tom ?? (anterior ? anterior.tom : letra?.tom ?? versao.tom) ?? '');
  const [origem, setOrigem] = useState<Origem>(aberta?.origem ?? { origem: letra?.origem ?? null, detalhe: letra?.detalheOrigem ?? '', declaro: false });
  useEffect(() => {
    if (conteudo !== salva) guardarNaAba(chave, { salva, conteudo, tom, origem: { ...origem, declaro: false } });
    else tirarDaAba(chave);
  }, [chave, salva, conteudo, tom, origem]);
  const [conferindo, setConferindo] = useState(false);
  const [recado, setRecado] = useState<{ texto: string; erro?: boolean } | null>(anterior && { texto: tr('Este é o texto antigo. Confira e salve para ele valer. O de agora continua em "Como estava antes".') }
    || aberta && { texto: tr('Continuei de onde você parou. Para deixar como estava, toque em Cancelar.') });
  /** Só preenche os campos: quem está escrevendo confere, diz a origem e salva. */
  const trazer = (texto: string) => {
    const lida = lerChordPro(texto);
    if (!lida.conteudo) { setRecado({ texto: tr('Este arquivo não tem letra nem acordes.'), erro: true }); return; }
    if (lida.conteudo.length > TAMANHO_MAXIMO_CIFRA) { setRecado({ texto: tr('Este texto é grande demais para uma música só.'), erro: true }); return; }
    setConteudo(lida.conteudo);
    if (lida.tom) setTom(lida.tom);
    setConferindo(true);
    setRecado({ texto: lida.capotraste
      ? tr('Pronto. O arquivo pede capotraste na casa {0}: confira se o tom abaixo é o dos acordes escritos, e não o que soa.', lida.capotraste)
      : tr('Pronto. Confira como ficou e o tom antes de salvar.') });
  };
  const abrirArquivo = () => {
    setRecado(null);
    escolherArquivo('', lerArquivoDeCifra).then((texto) => { if (texto !== null) trazer(texto); }, (e: Error) => setRecado({ texto: e.message, erro: true }));
  };
  const provavel = useMemo(() => outroTom(tom, tomDaCifra(conteudo)), [conteudo, tom]);
  const salvar = useMutation({
    mutationFn: () => api.salvarLetra(token, igrejaId, musicaId, versao.id, { conteudo, tom: tom || null, origem: origem.origem!, detalheOrigem: origem.detalhe, declaro: true }),
    onSuccess: (l) => { tirarDaAba(chave); aoSalvar(l); },
  });
  const falta = !conteudo.trim() ? tr('Para salvar, escreva a letra.') : !origemPronta(origem) ? tr('Para salvar, diga por que a igreja pode usar esta letra e marque a declaração.') : null;
  return (
    <View style={{ gap: espaco.p }}>
      <Rotulo>{tr('Letra e cifra')}</Rotulo>
      <Texto suave>{tr('Só a sua igreja vê. Ponha os acordes na linha de cima ou entre colchetes, e o nome da parte entre colchetes.')}</Texto>
      {temArquivos && (
        <Fila>
          <Acao titulo={tr('Trazer de um arquivo')} aoTocar={abrirArquivo} />
          <Acao titulo={tr('Ouvir uma gravação')} rotulo={tr('Ouvir uma gravação e montar o rascunho da cifra')} aoTocar={() => router.push({ pathname: '/ouvir-musica', params: { igrejaId, musica: musicaId, versao: versao.id } })} />
        </Fila>
      )}
      {!letra && !conteudo.trim() && (
        <DeOutraVersao versao={versao} outras={outras} musicaId={musicaId} igrejaId={igrejaId} token={token} aoUsar={(l, nome) => {
          setConteudo(l.conteudo ?? '');
          setTom(l.tom ?? '');
          setOrigem({ origem: l.origem, detalhe: l.detalheOrigem ?? '', declaro: false });
          setRecado({ texto: tr('Trouxe a letra de {0}. Mude o que for diferente nesta versão, marque a declaração e salve.', nome) });
        }} />
      )}
      {recado && (recado.erro ? <Aviso>{recado.texto}</Aviso> : <Texto suave>{recado.texto}</Texto>)}
      {conferindo ? <FolhaLetra letra={{ conteudo, tom: tom || null }} tom={tom || null} /> : (
        <Campo accessibilityLabel={tr('Letra e cifra')} value={conteudo} onChangeText={setConteudo} multiline maxLength={TAMANHO_MAXIMO_CIFRA} placeholder={EXEMPLO}
          autoCorrect={false} autoCapitalize="sentences"
          style={{ minHeight: 260, textAlignVertical: 'top', fontSize: 14, lineHeight: 20, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' }} />
      )}
      {!conferindo && ehChordPro(conteudo) && <Acao titulo={tr('Arrumar o texto em ChordPro')} aoTocar={() => trazer(conteudo)} />}
      {conteudo.trim() !== '' && <Acao titulo={conferindo ? tr('Voltar a escrever') : tr('Conferir como fica')} aoTocar={() => setConferindo((c) => !c)} />}
      <SeletorTom rotulo={tr('Tom em que a cifra está')} valor={tom} aoMudar={setTom} />
      {provavel && (
        <>
          <Texto suave>{tr('Pelos acordes, parece {0}. {1}', provavel, tom ? tr('Confira: com o tom errado, os acordes saem errados no tom do culto.') : tr('Sem o tom, o app não consegue passar os acordes para o tom do culto.'))}</Texto>
          <Acao titulo={tr('Usar o tom {0}', provavel)} aoTocar={() => setTom(provavel)} />
        </>
      )}
      <CamposOrigem valor={origem} aoMudar={setOrigem} oque={tr('esta letra')} />
      {salvar.isError && <Aviso>{salvar.error.message}</Aviso>}
      {falta && <Texto suave>{falta}</Texto>}
      <Botao titulo={tr('Salvar letra')} onPress={() => salvar.mutate()} carregando={salvar.isPending}
        desabilitado={!!falta} />
      <Acao titulo={tr('Cancelar')} aoTocar={() => { tirarDaAba(chave); fechar(); }} />
    </View>
  );
}
