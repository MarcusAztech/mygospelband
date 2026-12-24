import { tr } from '@/lib/idioma';
import { nomeNoHinario, type ItemEscala, type ItemRepertorio, type Letra, type MembroDoMinisterio, type QuemToca } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Linking, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { baixar } from '@/lib/baixar';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { dataBonita } from '@/lib/datas';
import { CombinadoDaMusica } from '@/lib/ensino/combinado';
import { passagemDoCulto } from '@/lib/ensino/passagem';
import { INSTRUMENTO_DA_FUNCAO } from '@/lib/ministerio/cores';
import { MinhaAnotacao } from '@/lib/musicas/anotacao';
import { Acao, Aviso, Fila, Links } from '@/lib/musicas/campos-musica';
import { avisoDaOrdem } from '@/lib/musicas/arranjo';
import { temArquivos } from '@/lib/musicas/arquivo-partitura';
import { Capotraste } from '@/lib/musicas/capotraste';
import { livroDoCulto } from '@/lib/musicas/chordpro';
import { diferencasDaPrincipal } from '@/lib/musicas/comparar-versoes';
import { resumoVersao, tempoDoRepertorio, textoTempo, versaoPrincipal } from '@/lib/musicas/dados';
import { textoDaEmenda } from '@/lib/musicas/combinados';
import { holyricsDoCulto } from '@/lib/musicas/holyrics';
import { FolhaLetra } from '@/lib/musicas/folha-letra';
import { doCulto } from '@/lib/musicas/folha-impressa';
import { Imprimir } from '@/lib/musicas/imprimir';
import { meusInstrumentos } from '@/lib/musicas/meus-instrumentos';
import { MapaEmFila } from '@/lib/musicas/mapa-em-fila';
import { Metronomo } from '@/lib/musicas/metronomo';
import { MudouDesdeAUltimaVez } from '@/lib/musicas/mudancas-cartao';
import { ouvirTudo } from '@/lib/musicas/ouvir-tudo';
import { ParaHolyrics } from '@/lib/musicas/para-holyrics';
import { AbrirPartituras } from '@/lib/musicas/partituras';
import { PreviaLuz } from '@/lib/musicas/previa-luz';
import { videoDaVersao } from '@/lib/musicas/trechos-do-video';
import { useCapo } from '@/lib/musicas/usar-capo';
import { CaminhoDoCulto } from '@/lib/movimento/caminho';
import { PreparoNoEnsaio } from '@/lib/prontidao';
import { useSessao } from '@/lib/sessao';
import { cores, espaco, fontes } from '@/lib/tema';
import { mudancaDeTom, semitons, tomComCapo } from '@/lib/tom';
import { BotaoVoltar } from '@/lib/voltar';

/** Tela do músico: o repertório do culto com tudo o que precisa para ensaiar em casa. */
export default function Ensaio() {
  const { id, igrejaId } = useLocalSearchParams<{ id: string; igrejaId: string }>();
  const { token } = useSessao();
  const router = useRouter();
  const cultos = useQuery({ queryKey: ['cultos', igrejaId], queryFn: () => api.cultos(token!, igrejaId), enabled: !!token });
  const culto = cultos.data?.itens.find((c) => c.id === id);
  const banda = bandaDaEscala(culto?.escala ?? []);
  const eu = useQuery({ queryKey: ['eu', token], queryFn: () => api.eu(token!), enabled: !!token });
  const letras = useQuery({ queryKey: ['letras-culto', igrejaId, id], queryFn: () => api.letrasDoCulto(token!, igrejaId, id), enabled: !!token && !!culto });
  const partituras = useQuery({ queryKey: ['partituras-culto', igrejaId, id], queryFn: () => api.partiturasDoCulto(token!, igrejaId, id), enabled: !!token && !!culto });
  // A versão deste encontro pode não ser a que a banda está acostumada a tocar.
  const musicas = useQuery({ queryKey: ['musicas-igreja', igrejaId], queryFn: () => api.musicasDaIgreja(token!, igrejaId), enabled: !!token && !!culto });
  const muda = (item: ItemRepertorio) => {
    const musica = musicas.data?.itens.find((m) => m.id === item.musicaId);
    const principal = musica && versaoPrincipal(musica);
    // O tom que vale é o do encontro, que já aparece no alto do cartão.
    return principal && item.versao && principal.id !== item.versao.id ? diferencasDaPrincipal({ ...principal, tom: null }, item.versao) : [];
  };
  const meus = meusInstrumentos(culto?.escala ?? [], eu.data?.usuario.id);
  const tudo = ouvirTudo(culto?.repertorio ?? []);
  // Só um metrônomo por vez.
  const [tocando, setTocando] = useState<number | null>(null);

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Ensaiar'), headerLeft: () => <BotaoVoltar para="/ministerio" /> }} />
      {!token && <Cartao titulo={tr('Ensaiar')}><Texto>{tr('Entre com seu e-mail para ver o repertório.')}</Texto></Cartao>}
      {!!token && cultos.isPending && <ActivityIndicator />}
      {cultos.isError && <Aviso>{tr('Não consegui carregar o repertório.')}</Aviso>}
      {cultos.data && !culto && <Cartao titulo={tr('Culto')}><Texto>{tr('Culto não encontrado.')}</Texto></Cartao>}
      {culto && (
        <Cartao titulo={dataBonita(culto.data)}>
          <Texto suave>{culto.repertorio.length === 0 ? tr('Repertório ainda não definido.') : tr('{0} {1} para ensaiar', culto.repertorio.length, culto.repertorio.length === 1 ? tr('música') : tr('músicas'))}</Texto>
          {textoTempo(tempoDoRepertorio(culto.repertorio.map((r) => r.versao))) && <Texto suave>{textoTempo(tempoDoRepertorio(culto.repertorio.map((r) => r.versao)))}</Texto>}
          <CaminhoDoCulto culto={culto} todos={cultos.data!.itens} igrejaId={igrejaId} token={token!} usuarioId={eu.data?.usuario.id} aqui="musicas" />
          {culto.repertorio.length > 0 && <Botao titulo={tr('Acompanhar no culto')} onPress={() => router.push({ pathname: '/acompanhar/[id]', params: { id: culto.id, igrejaId } })} />}
          <Fila>
            {culto.repertorio.length > 0 && <Acao titulo={tr('Passar o repertório')} aoTocar={() => router.push({ pathname: '/passar/[id]', params: { id: culto.id, igrejaId } })} />}
            {tudo && <Acao titulo={tr('Ouvir em sequência no YouTube ({0}{1})', tudo.quantas, tudo.quantas < culto.repertorio.length ? tr(' de {0}', culto.repertorio.length) : '')} aoTocar={() => void Linking.openURL(tudo.url)} />}
            {culto.repertorio.length > 0 && <Acao titulo={tr('Faixa guia')} aoTocar={() => router.push({ pathname: '/guia/[id]', params: { id: culto.id, igrejaId } })} />}
            {culto.repertorio.length > 0 && <Acao titulo={tr('Abrir o telão')} aoTocar={() => router.push({ pathname: '/telao/[id]', params: { id: culto.id, igrejaId } })} />}
            {culto.repertorio.length > 0 && <Acao titulo={tr('Tela do palco')} rotulo={tr('Abrir a tela do palco, para um monitor virado para a banda')} aoTocar={() => router.push({ pathname: '/telao/palco', params: { culto: culto.id, igrejaId } })} />}
            {culto.repertorio.length > 0 && letras.data && <Imprimir titulo={tr('Imprimir o repertório')} lista={doCulto(culto)} letras={letras.data.itens} />}
            {temArquivos && letras.data?.itens.some((l) => l.conteudo) && <Acao titulo={tr('Baixar as cifras deste culto')} aoTocar={() => baixar(livroDoCulto(culto.repertorio, letras.data.itens), `cifras-${new Date(culto.data).toLocaleDateString('sv-SE')}.cho`, 'text/plain')} />}
          </Fila>
          {letras.data?.itens.some((l) => l.conteudo) && <ParaHolyrics titulo={tr('Baixar as letras deste culto para o Holyrics')} nome={`holyrics-${new Date(culto.data).toLocaleDateString('sv-SE')}`} juntar={async () => holyricsDoCulto(culto.repertorio, letras.data.itens)} />}
        </Cartao>
      )}
      {culto && <MudouDesdeAUltimaVez cultoId={culto.id} itens={culto.repertorio} atualizando={cultos.isFetching} />}
      {culto?.repertorio.map((item, n) => (
        <Musica key={item.ordem} item={item} muda={muda(item)} emenda={textoDaEmenda(item, culto.repertorio[n + 1])}
          aoAbrir={() => router.push({ pathname: '/musica/[id]', params: { id: item.musicaId, igrejaId } })}
          aoTreinarPassagem={passagemDoCulto(culto.repertorio, item.ordem) ? () => router.push({ pathname: '/passagem/[id]', params: { id: culto.id, igrejaId, ordem: String(item.ordem) } }) : undefined}
          letra={letras.data?.itens.find((l) => l.versaoId === item.versao?.id && l.conteudo)} banda={banda} meus={meus}
          partituras={<AbrirPartituras partituras={partituras.data?.itens.filter((p) => p.versaoId === item.versao?.id) ?? []} igrejaId={igrejaId} token={token!} />} tocando={tocando === item.ordem}
          aoAlternar={() => setTocando((t) => (t === item.ordem ? null : item.ordem))}
          preparo={(
            <>
              <CombinadoDaMusica musicaId={item.musicaId} igrejaId={igrejaId} token={token!} />
              <MinhaAnotacao musicaId={item.musicaId} titulo={item.titulo} igrejaId={igrejaId} token={token!} />
              <Fila>
                <Acao titulo={tr('Treinar')} rotulo={tr('Treinar {0}', item.titulo)} aoTocar={() => router.push({ pathname: '/treino/[id]', params: { id: item.musicaId, igrejaId, cultoId: culto.id } })} />
                <Acao titulo={tr('Banda de apoio')} rotulo={tr('Tocar {0} com a banda de apoio', item.titulo)} aoTocar={() => router.push({ pathname: '/banda/[id]', params: { id: item.musicaId, igrejaId, cultoId: culto.id } })} />
                <Acao titulo={tr('Faixa guia')} rotulo={tr('Faixa guia de {0}', item.titulo)} aoTocar={() => router.push({ pathname: '/guia/[id]', params: { id: culto.id, igrejaId, musica: String(item.ordem) } })} />
                <Acao titulo={tr('Abrir a música')} aoTocar={() => router.push({ pathname: '/musica/[id]', params: { id: item.musicaId, igrejaId } })} />
              </Fila>
              {eu.data && <PreparoNoEnsaio cultoId={culto.id} musicaId={item.musicaId} igrejaId={igrejaId} token={token!} usuarioId={eu.data.usuario.id} />}
            </>
          )} />
      ))}
    </Tela>
  );
}

/** Quem está na escala vira a banda do palco; a mesma pessoa em duas funções aparece uma vez só. */
function bandaDaEscala(escala: ItemEscala[]): MembroDoMinisterio[] {
  const pessoas = new Map<string, MembroDoMinisterio>();
  for (const e of escala) {
    if (e.confirmacao === 'recusado') continue;
    const id = e.membroId ?? e.id;
    const p = pessoas.get(id) ?? { membroId: id, usuarioId: e.usuarioId ?? id, nome: e.nome, avatar: e.avatar, instrumentos: [] };
    pessoas.set(id, { ...p, instrumentos: [...p.instrumentos, INSTRUMENTO_DA_FUNCAO[e.funcao] ?? 'outro'] });
  }
  return [...pessoas.values()];
}

function Musica({ item, muda, emenda, aoTreinarPassagem, aoAbrir, letra, partituras, banda, meus, tocando, aoAlternar, preparo }: {
  item: ItemRepertorio; muda: string[]; emenda: string | null; aoTreinarPassagem?: () => void; aoAbrir: () => void; letra: Letra | undefined; partituras: ReactNode; banda: MembroDoMinisterio[]; meus: QuemToca[]; tocando: boolean; aoAlternar: () => void; preparo: ReactNode;
}) {
  const v = item.versao;
  const [luz, setLuz] = useState(false);
  const [folha, setFolha] = useState(false);
  const tom = item.tom ?? v?.tom ?? null;
  const [capo, setCapo] = useCapo(v?.id, tom);
  const comCapo = capo > 0 && !!letra && semitons(letra.tom, tom) !== null;
  const mudanca = mudancaDeTom(v?.tom ?? null, item.tom);
  return (
    <Cartao titulo={`${item.ordem}. ${item.titulo}`} acao={<View style={estilos.tom}><Text style={estilos.textoTom}>{tom ?? '–'}</Text></View>}>
      {item.hino && <Texto suave>{nomeNoHinario(item.hino)}</Texto>}
      {v ? <Texto suave>{resumoVersao(v)}</Texto> : <Texto suave>{tr('A liderança ainda não indicou a versão.')}</Texto>}
      {muda.length > 0 && <Texto>{tr('Não é a versão de sempre. {0}.', muda.join('. '))}</Texto>}
      {item.canta && <Texto forte>{tr('Quem canta: {0}', item.canta.nome)}</Texto>}
      {item.recado && <Texto forte>{tr('Neste encontro: {0}', item.recado)}</Texto>}
      {emenda && <Texto>{`${emenda}.`}</Texto>}
      {emenda && aoTreinarPassagem && <Acao titulo={tr('Treinar a passagem')} rotulo={tr('Treinar a passagem de {0} para a próxima', item.titulo)} aoTocar={aoTreinarPassagem} />}
      {mudanca && <Texto>{mudanca}</Texto>}
      {item.arranjo && <Texto forte>{tr('Arranjo só deste encontro:')}</Texto>}
      {v && <MapaEmFila mapa={v.mapa} meus={meus} video={videoDaVersao(v.links)} />}
      {v?.observacoes && <Texto>{v.observacoes}</Texto>}
      {v?.bpm && <Metronomo bpm={v.bpm} compasso={v.compasso} tocando={tocando} aoAlternar={aoAlternar} />}
      {avisoDaOrdem(letra?.foraDoArranjo) && (
        <>
          <Texto suave>{avisoDaOrdem(letra?.foraDoArranjo)}</Texto>
          <Acao titulo={tr('Abrir a música')} rotulo={tr('Abrir {0} para completar o mapa', item.titulo)} aoTocar={aoAbrir} />
        </>
      )}
      {letra && <Acao titulo={folha ? tr('Fechar a letra') : tr('Ver letra e cifra')} aoTocar={() => setFolha((f) => !f)} />}
      {letra && folha && <Capotraste letra={letra} tom={tom} casa={capo} aoMudar={setCapo} />}
      {letra && folha && <FolhaLetra letra={letra} tom={comCapo ? tomComCapo(tom, capo) : tom} />}
      {partituras}
      {v && v.mapa.length > 0 && <Acao titulo={luz ? tr('Fechar a luz do palco') : tr('Ver a luz do palco')} aoTocar={() => setLuz((l) => !l)} />}
      {v && luz && <PreviaLuz mapa={v.mapa} bpm={v.bpm} membros={banda} />}
      {v && <Links links={v.links} />}
      {preparo}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  tom: { minWidth: 48, height: 36, paddingHorizontal: espaco.p, borderRadius: 12, backgroundColor: cores.primaria, alignItems: 'center', justifyContent: 'center' },
  textoTom: { fontFamily: fontes.titulo, fontSize: 18, color: cores.sobrePrimaria },
});
