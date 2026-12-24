import { tr } from '@/lib/idioma';
import { TEMAS, type Musica } from '@mgb/contratos';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Fragment, useMemo, useState, type RefObject } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { versoesRapidas } from '@/lib/musicas/meio-tempo';
import { baixar } from '@/lib/baixar';
import { temArquivos } from '@/lib/musicas/arquivo-partitura';
import { Botao, Campo } from '@/lib/campos';
import { Cartao, Etiqueta, Tela, Texto } from '@/lib/componentes';
import { useIgreja } from '@/lib/igreja-atual';
import { Acao, Aviso, Fila } from '@/lib/musicas/campos-musica';
import { livroDaIgreja } from '@/lib/musicas/chordpro';
import { holyricsDaIgreja } from '@/lib/musicas/holyrics';
import { ParaHolyrics } from '@/lib/musicas/para-holyrics';
import { andamentoDaMusica, opcoesDeAndamento, type Andamento } from '@/lib/musicas/andamento';
import { textoHinario } from '@/lib/musicas/hinario';
import { aprendendo, daIgrejaPrimeiro, emUso, fazTempo, filtrarMusicas, incompletas, mesmoNome, NOME_SITUACAO, NOME_TEMA, nossa, oQueFalta, paraCompletar, resumoVersao, sugeridas, textoSugestao, textoUso, tomSugerido, versaoPrincipal } from '@/lib/musicas/dados';
import { NOME_ORDEM, ordenarMusicas, proximaOrdem, type Ordem } from '@/lib/musicas/ordenar';
import { usePelaLetra } from '@/lib/musicas/pela-letra';
import { musicasDaPlanilha, planilhaDasMusicas } from '@/lib/musicas/planilha';
import { Pilulas } from '@/lib/pilulas';
import { cores, espaco, fontes } from '@/lib/tema';
import { faltaMapa } from '@/lib/musicas/sem-mapa';
import { ComVoo, type Caixa } from '@/lib/movimento/voo';
import { TicoDiz } from '@/lib/tico';

const nomeCamada = { nosso: tr('Nosso'), comunidade: tr('Da comunidade'), igreja: tr('Da igreja') } as const;
const tomCamada = { nosso: 'marca', comunidade: 'neutro', igreja: 'ambar' } as const;
const PAGINA = 50;
const NENHUMA: Musica[] = [];

export default function Musicas() {
  const router = useRouter();
  const [escolhida, setEscolhida] = useState<string | null>(null);
  const { token, igrejas, igrejaId, lider, carregando } = useIgreja(escolhida);
  // Com igreja, traz também o banco dela e as versões; sem igreja, só o catálogo público.
  const musicas = useQuery({
    queryKey: igrejaId ? ['musicas-igreja', igrejaId] : ['musicas'],
    queryFn: () => (igrejaId ? api.musicasDaIgreja(token!, igrejaId) : api.musicas()),
    enabled: !carregando,
  });
  const [busca, setBusca] = useState('');
  const [tema, setTema] = useState<string | null>(null);
  const [andamento, setAndamento] = useState<Andamento | null>(null);
  const [ordem, setOrdem] = useState<Ordem>('nome');
  const [mostrar, setMostrar] = useState(PAGINA);
  const todas = useMemo(() => daIgrejaPrimeiro(musicas.data?.itens ?? []), [musicas.data]);
  const esquecidas = useMemo(() => fazTempo(todas), [todas]);
  const pedidas = useMemo(() => sugeridas(todas), [todas]);
  const faltando = useMemo(() => (igrejaId ? incompletas(todas) : []), [igrejaId, todas]);
  const novas = useMemo(() => aprendendo(todas), [todas]);
  const guardadas = useMemo(() => todas.filter((m) => m.situacao === 'guardada'), [todas]);
  const daPlanilha = useMemo(() => (igrejaId ? musicasDaPlanilha(todas) : []), [igrejaId, todas]);
  const iguais = useMemo(() => (lider ? mesmoNome(todas).length : 0), [lider, todas]);
  const copia = useMutation({
    mutationFn: () => api.letrasDaIgreja(token!, igrejaId!),
    onSuccess: (letras) => { if (letras.length > 0) baixar(livroDaIgreja(todas, letras), `cifras-da-igreja-${new Date().toLocaleDateString('sv-SE')}.cho`, 'text/plain'); },
  });
  const [mais, setMais] = useState(false);
  const [grupo, setGrupo] = useState<'sugeridas' | 'esquecidas' | 'faltando' | 'aprendendo' | 'guardadas' | null>(null);
  const doGrupo = grupo === 'sugeridas' ? pedidas : grupo === 'esquecidas' ? esquecidas : grupo === 'faltando' ? faltando : grupo === 'aprendendo' ? novas : grupo === 'guardadas' ? guardadas : NENHUMA;
  // A última do grupo saiu: volta para todas, em vez de uma tela vazia.
  // Guardada só aparece no filtro dela ou para quem procura pelo nome.
  const base = useMemo(() => (doGrupo.length > 0 ? doGrupo : busca.trim() ? todas : todas.filter(emUso)), [doGrupo, busca, todas]);
  // Os grupos já vêm na ordem deles.
  const ordenavel = doGrupo.length === 0 && todas.filter((m) => m.uso?.ultimaVez).length > 1;
  const lista = useMemo(() => {
    const achadas = filtrarMusicas(base, busca, tema).filter((m) => !andamento || andamentoDaMusica(m) === andamento);
    return ordenavel ? daIgrejaPrimeiro(ordenarMusicas(achadas, ordem)) : achadas;
  }, [base, busca, tema, andamento, ordenavel, ordem]);
  // Quem só lembra de um pedaço da letra também acha; as que o nome já trouxe não se repetem.
  const letra = usePelaLetra({ igrejaId, token, busca, musicas: todas });
  const pelaLetra = letra.achadas.filter(({ musica }) => doGrupo.length === 0 && (!tema || musica.temas.includes(tema)) && (!andamento || andamentoDaMusica(musica) === andamento) && !lista.includes(musica));
  // Sem busca nem filtro, o catálogo público fica fechado: a igreja vê primeiro o que é dela.
  const nossas = useMemo(() => lista.filter(nossa), [lista]);
  const publicas = lista.length - nossas.length;
  const [catalogo, setCatalogo] = useState(false);
  const separado = !!igrejaId && doGrupo.length === 0 && nossas.length > 0 && publicas > 0;
  const fechado = separado && !catalogo && !busca.trim() && !tema && !andamento;
  const visiveis = fechado ? nossas : lista;
  // Só os temas que existem no catálogo viram filtro.
  const completar = mais ? paraCompletar(todas).length : 0;
  const rapidas = mais ? versoesRapidas(todas).length : 0;
  const andamentos = useMemo(() => opcoesDeAndamento(todas), [todas]);
  const temas = TEMAS.filter((t) => todas.some((m) => m.temas.includes(t)));

  return (
    <Tela titulo={tr('Músicas')} subtitulo={igrejaId ? tr('Banco da igreja e catálogo público') : tr('Catálogo oficial e da comunidade')}>
      {igrejas.length > 1 && <Pilulas opcoes={igrejas.map((i) => ({ valor: i.id, rotulo: i.nome }))} valor={igrejaId} aoEscolher={setEscolhida} />}
      {igrejaId && (
        <View style={estilos.botoes}>
          <View style={estilos.botao}><Botao titulo={tr('Nova música')} onPress={() => router.push({ pathname: '/musica-nova', params: { igrejaId } })} /></View>
          <View style={estilos.botao}><Botao secundario titulo={tr('Repertórios')} onPress={() => router.push({ pathname: '/repertorios', params: { igrejaId } })} /></View>
        </View>
      )}
      {igrejaId && (
        <Fila>
          {todas.some((m) => m.versoes.some((v) => v.daIgreja)) && <Acao titulo={tr('Abrir uma cifra')} aoTocar={() => router.push({ pathname: '/tocar', params: { igrejaId } })} />}
          <Acao titulo={mais ? tr('Fechar as opções') : tr('Trazer, baixar e relatórios')} aoTocar={() => setMais((m) => !m)} />
        </Fila>
      )}
      {igrejaId && mais && (
        <Cartao>
          {temArquivos && <Acao titulo={tr('Trazer a planilha da igreja (Excel)')} aoTocar={() => router.push({ pathname: '/musicas-planilha', params: { igrejaId } })} />}
          <Acao titulo={tr('Colar a lista que a igreja já tem')} aoTocar={() => router.push({ pathname: '/musicas-lista', params: { igrejaId } })} />
          {completar > 0 && <Acao titulo={tr('Completar o que falta, uma por vez ({0})', completar)} aoTocar={() => router.push({ pathname: '/musicas-completar', params: { igrejaId } })} />}
          {todas.some((m) => m.camada === 'igreja') && <Acao titulo={tr('Marcar o momento do culto de várias')} aoTocar={() => router.push({ pathname: '/musicas-momentos', params: { igrejaId } })} />}
          {rapidas > 0 && <Acao titulo={tr('Conferir o BPM das animadas ({0})', rapidas)} aoTocar={() => router.push({ pathname: '/musicas-andamento', params: { igrejaId } })} />}
          {todas.some((m) => m.versoes.some((v) => v.daIgreja)) && <Acao titulo={tr('Escrever as cifras que faltam')} aoTocar={() => router.push({ pathname: '/musicas-sem-cifra', params: { igrejaId } })} />}
          {temArquivos && <Acao titulo={tr('Trazer letras e cifras de arquivos')} aoTocar={() => router.push({ pathname: '/musicas-cifras', params: { igrejaId } })} />}
          {lider && faltaMapa(todas) && <Acao titulo={tr('Montar os mapas pelas partes da cifra')} aoTocar={() => router.push({ pathname: '/musicas-mapas', params: { igrejaId } })} />}
          {todas.some((m) => m.versoes.some((v) => v.daIgreja)) && <Acao titulo={tr('Ver o que cada pessoa canta e em que tom')} aoTocar={() => router.push({ pathname: '/musicas-por-pessoa', params: { igrejaId } })} />}
          <Acao titulo={tr('Ver o que a igreja mais tocou')} aoTocar={() => router.push({ pathname: '/relatorio-musicas', params: { igrejaId } })} />
          {lider && todas.some(nossa) && <Acao titulo={tr('Guardar as que a igreja não toca mais')} aoTocar={() => router.push({ pathname: '/musicas-arrumar', params: { igrejaId } })} />}
          {lider && <Acao titulo={tr('Procurar músicas repetidas')} aoTocar={() => router.push({ pathname: '/musicas-repetidas', params: { igrejaId } })} />}
          {Platform.OS === 'web' && daPlanilha.length > 0 && (
            <Acao titulo={tr('Baixar as músicas da igreja em planilha ({0})', daPlanilha.length)}
              aoTocar={() => baixar(planilhaDasMusicas(daPlanilha), `musicas-da-igreja-${new Date().toLocaleDateString('sv-SE')}.csv`)} />
          )}
          {lider && temArquivos && daPlanilha.length > 0 && (
            <Acao titulo={copia.isPending ? tr('Juntando as cifras…') : tr('Baixar todas as cifras da igreja')} aoTocar={() => { if (!copia.isPending) copia.mutate(); }} />
          )}
          {copia.isError && <Aviso>{copia.error.message}</Aviso>}
          {copia.data?.length === 0 && <Texto suave>{tr('A igreja ainda não tem cifras guardadas.')}</Texto>}
          {lider && daPlanilha.length > 0 && (
            <ParaHolyrics titulo={tr('Baixar todas as letras para o Holyrics')} nome={`holyrics-${new Date().toLocaleDateString('sv-SE')}`} juntar={async () => holyricsDaIgreja(todas, await api.letrasDaIgreja(token!, igrejaId))} />
          )}
        </Cartao>
      )}
      {igrejaId && iguais > 0 && <Acao titulo={tr('Ver músicas com o mesmo nome ({0})', iguais)} aoTocar={() => router.push({ pathname: '/musicas-repetidas', params: { igrejaId } })} />}
      {!carregando && !!token && !igrejaId && (
        <Cartao>
          <Texto>{tr('Para cadastrar músicas e montar repertórios, entre na sua igreja ou crie uma.')}</Texto>
          <Botao titulo={tr('Entrar ou criar igreja')} onPress={() => router.navigate('/perfil')} />
        </Cartao>
      )}
      {igrejaId && musicas.data && !todas.some(nossa) && (
        <Cartao titulo={tr('Comece pelo que a igreja já toca')}>
          <Texto suave>{tr('Tem uma lista na planilha, no bloco de notas ou no grupo? Cole aqui e cadastre todas de uma vez.')}</Texto>
          <Botao titulo={tr('Colar a lista')} onPress={() => router.push({ pathname: '/musicas-lista', params: { igrejaId } })} />
          {temArquivos && <Botao secundario titulo={tr('Trazer a planilha')} onPress={() => router.push({ pathname: '/musicas-planilha', params: { igrejaId } })} />}
        </Cartao>
      )}
      <Campo value={busca} onChangeText={(t) => { setBusca(t); setMostrar(PAGINA); }} placeholder={igrejaId ? tr('Nome, autor ou pedaço da letra…') : tr('Buscar música, autor ou artista…')} autoCorrect={false} />
      {temas.length > 0 && (
        <Pilulas opcoes={temas.map((t) => ({ valor: t as string, rotulo: NOME_TEMA[t] }))} valor={tema} aoEscolher={(t) => setTema(t === tema ? null : t)} />
      )}
      {andamentos.length > 0 && (
        <Pilulas opcoes={andamentos} valor={andamento} aoEscolher={(a) => { setAndamento(a === andamento ? null : a); setMostrar(PAGINA); }} />
      )}
      {pedidas.length + esquecidas.length + faltando.length + novas.length + guardadas.length > 0 && (
        <Pilulas valor={grupo} aoEscolher={(g) => { setGrupo(g === grupo ? null : g); setMostrar(PAGINA); }}
          opcoes={[
            ...(pedidas.length > 0 ? [{ valor: 'sugeridas' as const, rotulo: tr('Sugeridas ({0})', pedidas.length) }] : []),
            ...(novas.length > 0 ? [{ valor: 'aprendendo' as const, rotulo: tr('Aprendendo ({0})', novas.length) }] : []),
            ...(esquecidas.length > 0 ? [{ valor: 'esquecidas' as const, rotulo: tr('Faz tempo que não toca ({0})', esquecidas.length) }] : []),
            ...(faltando.length > 0 ? [{ valor: 'faltando' as const, rotulo: tr('Falta completar ({0})', faltando.length) }] : []),
            ...(guardadas.length > 0 ? [{ valor: 'guardadas' as const, rotulo: tr('Guardadas ({0})', guardadas.length) }] : []),
          ]} />
      )}
      {grupo === 'faltando' && faltando.length > 0 && igrejaId && (
        <Botao secundario titulo={tr('Completar em sequência')} onPress={() => router.push({ pathname: '/musicas-completar', params: { igrejaId } })} />
      )}
      {(carregando || musicas.isPending) && <ActivityIndicator color={cores.primaria} />}
      {musicas.isError && <Cartao><Texto>{tr('Não consegui carregar as músicas. Confira a internet e tente de novo.')}</Texto></Cartao>}
      {musicas.data && todas.length === 0 && (
        <TicoDiz>{igrejaId ? tr('Nenhuma música ainda. Cadastra as primeiras que o repertório de domingo não se monta sozinho.')
          : tr('O catálogo ainda tá vazio. Entra na sua igreja pelo Perfil para cadastrar as músicas de vocês.')}</TicoDiz>
      )}
      {todas.length > 0 && lista.length === 0 && pelaLetra.length === 0 && <Texto suave>{letra.procurando ? tr('Procurando nas letras…') : busca.trim() ? tr('Nada com essa busca.') : tr('Nenhuma com esse filtro.')}</Texto>}
      {pelaLetra.length > 0 && igrejaId && (
        <Cartao titulo={tr('Encontrei na letra')}>
          {pelaLetra.map(({ musica, trecho }) => (
            <Pressable key={musica.id} accessibilityRole="link" accessibilityLabel={tr('Abrir {0}', musica.titulo)} style={estilos.naLetra}
              onPress={() => router.push({ pathname: '/musica/[id]', params: { id: musica.id, igrejaId } })}>
              <Text style={estilos.titulo}>{musica.titulo}</Text>
              <Texto suave>{`“${trecho}”`}</Texto>
            </Pressable>
          ))}
        </Cartao>
      )}
      {ordenavel && lista.length > 1 && <Acao titulo={tr('Ordem: {0}', NOME_ORDEM[ordem])} rotulo={tr('Ordem: {0}. Mudar para {1}', NOME_ORDEM[ordem], NOME_ORDEM[proximaOrdem(ordem)])} aoTocar={() => { setOrdem(proximaOrdem); setMostrar(PAGINA); }} />}
      {separado && <Texto forte>{tr('Da igreja ({0})', nossas.length)}</Texto>}
      {visiveis.slice(0, mostrar).map((m, n) => {
        const v = versaoPrincipal(m);
        const uso = textoUso(m.uso);
        const falta = grupo === 'faltando' ? oQueFalta(m) : null;
        const pedido = textoSugestao(m.sugestao);
        const cartao = (refDoTom?: RefObject<Caixa | null>) => (
          <Cartao>
            <View style={estilos.linha}>
              <View ref={refDoTom} style={estilos.tom}><Text style={estilos.textoTom}>{tomSugerido(m, v) || '–'}</Text></View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={estilos.titulo} numberOfLines={1}>{m.titulo}</Text>
                <Texto suave>{(v ? resumoVersao(v) : [textoHinario(m), m.autores.join(', '), m.bpm && `${m.bpm} BPM`].filter(Boolean).join(' · ')) || tr('Sem versão indicada')}</Texto>
                {uso && <Texto suave>{uso}</Texto>}
                {falta && <Texto suave>{falta}</Texto>}
                {pedido && <Texto suave>{pedido}</Texto>}
                {m.versoes.length > 1 && <Texto suave>{tr('{0} versões', m.versoes.length)}</Texto>}
              </View>
              {m.situacao && <Etiqueta tom={m.situacao === 'aprendendo' ? 'ambar' : 'neutro'}>{NOME_SITUACAO[m.situacao]}</Etiqueta>}
              {!(igrejaId && m.camada === 'igreja') && <Etiqueta tom={tomCamada[m.camada]}>{nomeCamada[m.camada]}</Etiqueta>}
            </View>
          </Cartao>
        );
        return igrejaId ? (
          <Fragment key={m.id}>
            {separado && n === nossas.length && <Texto forte>{tr('Catálogo público ({0})', publicas)}</Texto>}
            <ComVoo chave={`musica:${m.id}`}>{(voo) => (
              <Pressable accessibilityRole="link" accessibilityLabel={tr('Abrir {0}', m.titulo)} style={({ pressed }) => pressed && { transform: [{ scale: 0.98 }] }}
                onPress={() => voo.ir(() => router.push({ pathname: '/musica/[id]', params: { id: m.id, igrejaId } }))}>{cartao(voo.ref)}</Pressable>
            )}</ComVoo>
          </Fragment>
        ) : <View key={m.id}>{cartao()}</View>;
      })}
      {fechado && nossas.length <= mostrar && <Acao titulo={tr('Ver o catálogo público ({0})', publicas)} aoTocar={() => setCatalogo(true)} />}
      {visiveis.length > mostrar && <Botao secundario titulo={tr('Mostrar mais')} onPress={() => setMostrar((n) => n + PAGINA)} />}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  botoes: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  botao: { flexGrow: 1, flexBasis: 160 },
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.m - 4 },
  tom: { width: 44, height: 44, borderRadius: 14, backgroundColor: cores.primariaClara, alignItems: 'center', justifyContent: 'center' },
  textoTom: { fontFamily: fontes.titulo, color: cores.primariaTexto, fontSize: 16 },
  naLetra: { paddingVertical: espaco.p, gap: 2 },
  titulo: { fontFamily: fontes.textoForte, fontSize: 16, color: cores.texto },
});
