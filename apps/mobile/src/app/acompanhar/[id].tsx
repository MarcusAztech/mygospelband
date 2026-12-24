import { tr } from '@/lib/idioma';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { fileirasDaParte } from '@/lib/banda/lugar-na-cifra';
import { PainelDaBanda } from '@/lib/banda/painel';
import { SinalDaBanda } from '@/lib/banda/sinal';
import { liberarSom, useSomGuia } from '@/lib/banda/som-guia';
import { relogioDaBanda, useBanda, useLugar } from '@/lib/banda/usar-banda';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { LerAnotacao } from '@/lib/musicas/anotacao';
import { Acao, Aviso, Redondo } from '@/lib/musicas/campos-musica';
import { Capotraste } from '@/lib/musicas/capotraste';
import { moverTom, tomNaParte } from '@/lib/musicas/ajustar-lista';
import { textoDaEmenda } from '@/lib/musicas/combinados';
import { FolhaLetra } from '@/lib/musicas/folha-letra';
import { meusInstrumentos } from '@/lib/musicas/meus-instrumentos';
import { MapaEmFila } from '@/lib/musicas/mapa-em-fila';
import { Espontaneo } from '@/lib/musicas/espontaneo-tela';
import { BarraDoFundo, LigarFundo } from '@/lib/musicas/fundo-continuo';
import { useFundoSegueATroca } from '@/lib/musicas/usar-fundo';
import { Metronomo } from '@/lib/musicas/metronomo';
import { AbrirPartituras } from '@/lib/musicas/partituras';
import { useTeclado, useTelaAcesa } from '@/lib/musicas/tela-telao';
import { acharTela, fileirasDoCulto, telasDoCulto } from '@/lib/musicas/telao';
import { NOME_DA_VISAO, VISOES, visaoInicial, visaoPossivel, type Visao } from '@/lib/musicas/visao';
import { VerPartitura } from '@/lib/musicas/ver-partitura';
import { temArquivos } from '@/lib/musicas/arquivo-partitura';
import { criarEscolha } from '@/lib/guardar-escolha';
import { useCapo } from '@/lib/musicas/usar-capo';
import { useTamanho } from '@/lib/musicas/usar-tamanho';
import { useRolagem } from '@/lib/musicas/usar-rolagem';
import { useTelaRemota } from '@/lib/musicas/telao-remoto';
import { Pilulas } from '@/lib/pilulas';
import { useSessao } from '@/lib/sessao';
import { cores, espaco, fontes } from '@/lib/tema';
import { semitons, tomComCapo } from '@/lib/tom';
import { BotaoVoltar } from '@/lib/voltar';

const useVisao = criarEscolha<Visao>('mgb.visao', VISOES);

/** Tela do músico durante o culto: a cifra no tom do culto, que anda junto com quem comanda o telão. */
export default function Acompanhar() {
  const { id, igrejaId } = useLocalSearchParams<{ id: string; igrejaId: string }>();
  const { token } = useSessao();
  const router = useRouter();
  const cultos = useQuery({ queryKey: ['cultos', igrejaId], queryFn: () => api.cultos(token!, igrejaId), enabled: !!token });
  const letras = useQuery({ queryKey: ['letras-culto', igrejaId, id], queryFn: () => api.letrasDoCulto(token!, igrejaId, id), enabled: !!token });
  const partituras = useQuery({ queryKey: ['partituras-culto', igrejaId, id], queryFn: () => api.partiturasDoCulto(token!, igrejaId, id), enabled: !!token });
  const eu = useQuery({ queryKey: ['eu', token], queryFn: () => api.eu(token!), enabled: !!token });
  const culto = cultos.data?.itens.find((c) => c.id === id);
  const repertorio = culto?.repertorio;
  const meus = meusInstrumentos(culto?.escala ?? [], eu.data?.usuario.id);
  const telas = useMemo(() => telasDoCulto(repertorio ?? [], letras.data?.itens ?? []), [repertorio, letras.data]);
  const fileiras = useMemo(() => fileirasDoCulto(repertorio ?? [], letras.data?.itens ?? []), [repertorio, letras.data]);

  const [noAr, setNoAr] = useState<Parameters<typeof acharTela>[1] | null>(null);
  // Escolheu uma música na mão: para de seguir até a pessoa pedir de volta.
  const [naMao, setNaMao] = useState<number | null>(null);
  // A música em que o metrônomo está ligado: trocar de música desliga.
  const [pulsando, setPulsando] = useState<number | null>(null);
  const [tamanho, mudarTamanho] = useTamanho();
  // Subiu ou desceu na hora: vale só aqui, por música, até sair da tela.
  const [ajustes, setAjustes] = useState<Record<number, number>>({});
  // Tela apagada, aviso e versículo não mudam nada aqui: a banda fica na cifra em que estava.
  const sinal = useTelaRemota({ token, igrejaId, cultoId: id }, (t) => { if (t && t.musica > 0) setNoAr(t); });
  // A banda sincronizada: alguém começou a música pela faixa guia.
  const banda = useBanda({ token, igrejaId, cultoId: id });
  const lugar = useLugar(banda.andamento, relogioDaBanda);
  const noTempo = lugar && lugar.fase !== 'fim' ? banda.andamento : null;
  const [ouvindo, setOuvindo] = useState(false);
  /** A tela do momento espontâneo. */
  const [livre, setLivre] = useState(false);
  useSomGuia(noTempo, relogioDaBanda, ouvindo);
  useTelaAcesa();

  const atual = noAr && telas.length > 0 ? acharTela(telas, noAr) : -1;
  // Quem passa a letra no telão manda na folha; sem ele, vale a música que a banda começou.
  const peloTelao = naMao === null && sinal !== 'parado' && atual >= 0;
  const ordem = naMao ?? (peloTelao ? telas[atual]?.musica : banda.andamento?.musica ?? telas[atual]?.musica) ?? repertorio?.[0]?.ordem;
  const item = repertorio?.find((r) => r.ordem === ordem);
  const pelaBanda = naMao === null && !peloTelao && !!noTempo;
  const seguindo = peloTelao || pelaBanda;
  const proxima = repertorio?.[repertorio.findIndex((r) => r.ordem === ordem) + 1];
  const letra = letras.data?.itens.find((l) => l.versaoId === item?.versao?.id && l.conteudo);
  const parteDaBanda = pelaBanda && lugar && lugar.fase !== 'fim' ? lugar.parte : null;
  const destaque = useMemo(() => {
    if (parteDaBanda !== null) return letra?.conteudo ? fileirasDaParte(letra.conteudo, noTempo!.partes, parteDaBanda) ?? undefined : undefined;
    return peloTelao ? fileiras[atual] : undefined;
    // As partes só mudam com a música, que troca a letra junto.
  }, [parteDaBanda, letra, peloTelao, fileiras, atual]);
  const combinado = item?.tom ?? item?.versao?.tom ?? null;
  const ajuste = (ordem !== undefined && ajustes[ordem]) || 0;
  const tom = combinado && ajuste ? moverTom(combinado, ajuste) : combinado;
  // No arranjo do culto o tom pode subir no meio da música: o quadro do tom e o fundo contínuo vão junto com a banda.
  const tomDaBanda = tom && parteDaBanda !== null ? tomNaParte(tom, noTempo!.partes, parteDaBanda) : null;
  const tomAgora = tomDaBanda ?? tom;
  useFundoSegueATroca(`${ordem}|${tom}`, tomDaBanda);
  const ajustar = (n: number) => { if (ordem !== undefined) setAjustes((a) => ({ ...a, [ordem]: n % 12 })); };
  // Sem pausa até a próxima: quem toca precisa saber antes de chegar ao fim.
  const emenda = item ? textoDaEmenda(item, proxima) : null;
  // Sem saber o tom em que a cifra foi escrita, não dá para mudar os acordes com segurança.
  const podeCapo = !!letra && semitons(letra.tom, tom) !== null;
  // Cada música tem o seu capotraste, o mesmo escolhido no ensaio.
  const [casa, setCasa] = useCapo(item?.versao?.id, tom);
  const capo = podeCapo ? casa : 0;
  const tomDaMao = capo ? tomComCapo(tom, capo) : tom;

  // Cada um vê o que precisa: quem canta, a letra; quem toca, os acordes ou a partitura.
  const [escolhida, setVisao] = useVisao();
  const minhasPartituras = temArquivos ? partituras.data?.itens.filter((p) => p.versaoId === item?.versao?.id && !p.retirada) ?? [] : [];
  const visao = visaoPossivel(escolhida ?? visaoInicial(culto?.escala ?? [], eu.data?.usuario.id), minhasPartituras.length > 0);

  const rolagem = useRef<ComponentRef<typeof ScrollView>>(null);
  const topoDaFolha = useRef(0);
  const fimDaFolha = useRef(0);
  const irPara = (y: number) => rolagem.current?.scrollTo({ y: Math.max(0, topoDaFolha.current + y - 60), animated: true });
  const rolar = useRolagem(rolagem, { duracaoSegundos: item?.versao?.duracaoSegundos, musica: ordem, guiada: seguindo });
  // Pedal de virar página (Bluetooth), que o aparelho enxerga como teclado.
  useTeclado((comando) => {
    if (comando !== 'proxima' && comando !== 'anterior') return;
    // Seguindo o telão, quem troca de música é quem comanda.
    if (rolar.virar(comando, fimDaFolha.current) || seguindo || !repertorio) return;
    const outra = repertorio[repertorio.findIndex((r) => r.ordem === ordem) + (comando === 'proxima' ? 1 : -1)];
    if (outra) setNaMao(outra.ordem);
  }, { umaPorVez: true });
  const noTitulo = peloTelao && !!telas[atual]?.abertura;
  useEffect(() => { if (noTitulo) rolagem.current?.scrollTo({ y: 0, animated: true }); }, [noTitulo, ordem]);

  if (!repertorio?.length || !letras.data) {
    return (
      <Tela>
        <Cabecalho igrejaId={igrejaId} id={id} />
        {!token && <Cartao titulo={tr('Acompanhar')}><Texto>{tr('Entre com seu e-mail para acompanhar o culto.')}</Texto></Cartao>}
        {!!token && (cultos.isPending || letras.isPending) && <ActivityIndicator color={cores.primaria} />}
        {(cultos.isError || letras.isError) && <Aviso>{tr('Não consegui carregar as cifras do culto.')}</Aviso>}
        {cultos.data && letras.data && <Cartao titulo={tr('Acompanhar')}><Texto>{tr('Repertório ainda não definido.')}</Texto></Cartao>}
      </Tela>
    );
  }
  // Com a banda no tempo, a luz dela é a que vale.
  const metronomo = item?.versao?.bpm && !noTempo
    ? <Metronomo mudo bpm={item.versao.bpm} compasso={item.versao.compasso} tocando={pulsando === ordem} aoAlternar={() => setPulsando((p) => (p === ordem ? null : ordem!))} />
    : null;
  return (
    <View style={estilos.tela}>
      <Cabecalho igrejaId={igrejaId} id={id} />
      <View style={estilos.barra}>
        <View style={estilos.linha}>
          <View style={{ flex: 1 }}>
            <Text style={estilos.titulo} numberOfLines={1} accessibilityRole="header">{item?.titulo}</Text>
            <Texto suave={!emenda} forte={!!emenda}>{`${item?.canta ? tr('{0} canta · ', item.canta.nome.split(' ')[0]) : ''}${emenda ?? (proxima ? tr('A seguir: {0}{1}', proxima.titulo, proxima.tom ? ` · ${proxima.tom}` : '') : tr('Última música'))}`}</Texto>
          </View>
          <View style={estilos.tom} accessibilityLabel={tr('Tom {0}', tomAgora ?? tr('não informado'))}><Text style={estilos.textoTom}>{tomAgora ?? '–'}</Text></View>
        </View>
        <View style={estilos.linha}>
          <View style={{ flex: 1 }}>
            {sinal === 'sem internet' ? <Aviso>{tr('Sem internet. Role a cifra com o dedo.')}</Aviso>
              : <Texto suave>{peloTelao ? tr('Seguindo quem comanda o telão') : pelaBanda ? tr('Seguindo a banda{0}', banda.por ? tr(', com {0}', banda.por.nome.split(' ')[0]) : '') : naMao !== null && (sinal === 'no ar' || noTempo) ? tr('Você saiu do lugar') : tr('Esperando alguém começar pela faixa guia ou pelo telão')}</Texto>}
          </View>
          {naMao !== null && ((sinal !== 'parado' && noAr) || noTempo) && <Acao titulo={tr('Voltar a seguir')} aoTocar={() => setNaMao(null)} />}
          <Redondo rotulo={tr('Diminuir a letra')} texto="A−" aoTocar={() => mudarTamanho(-1)} />
          <Redondo rotulo={tr('Aumentar a letra')} texto="A+" aoTocar={() => mudarTamanho(1)} />
        </View>
        <SinalDaBanda token={token} igrejaId={igrejaId} cultoId={id} mapa={item?.versao?.mapa ?? []} tom={tom} combinado={combinado}
          responder={(s) => {
            // O tom novo só vale para quem tocar aqui: cada um muda quando a sua mão puder.
            const passos = s.tom ? semitons(combinado, s.tom) : null;
            if (passos !== null && semitons(tom, s.tom!) !== 0) return <View style={{ alignItems: 'flex-start' }}><Acao titulo={tr('Passar minha cifra para {0}', s.tom)} aoTocar={() => ajustar(passos)} /></View>;
            if (s.tipo === 'espontaneo' && visao !== 'letra' && tom) return <View style={{ alignItems: 'flex-start' }}><Acao titulo={tr('Ver os acordes')} aoTocar={() => setLivre(true)} /></View>;
            return null;
          }} />
        {noTempo && lugar && (
          <View style={{ gap: espaco.p }}>
            {noTempo.musica !== ordem && <Texto suave>{tr('A banda está em {0}', noTempo.titulo)}</Texto>}
            <PainelDaBanda pequeno andamento={noTempo} lugar={lugar} />
            <View style={{ alignItems: 'flex-start' }}><Acao titulo={ouvindo ? tr('Calar o guia') : tr('Ouvir o guia no fone')} aoTocar={() => { liberarSom(); setOuvindo((o) => !o); }} /></View>
          </View>
        )}
        {letra && !seguindo && rolar.podeRolar && (
          <View style={estilos.linha}>
            <View style={{ flex: 1, alignItems: 'flex-start' }}><Acao titulo={rolar.rolando ? tr('Parar de rolar') : tr('Rolar sozinha')} aoTocar={rolar.alternar} /></View>
            <Texto suave>{`${String(rolar.ritmo).replace('.', ',')}×`}</Texto>
            <Redondo rotulo={tr('Rolar mais devagar')} texto="−" aoTocar={() => rolar.mudarRitmo(-1)} />
            <Redondo rotulo={tr('Rolar mais rápido')} texto="+" aoTocar={() => rolar.mudarRitmo(1)} />
          </View>
        )}
        {/* Ligado, o pulso fica à vista enquanto a folha rola. */}
        {pulsando === ordem && metronomo}
        <BarraDoFundo tom={tomAgora} />
      </View>
      {/* Música nova começa do topo: a chave refaz a rolagem. */}
      <ScrollView key={ordem} ref={rolagem} {...rolar.propsDaFolha} style={{ flex: 1 }} contentContainerStyle={estilos.conteudo}>
        {repertorio.length > 1 && <Pilulas opcoes={repertorio.map((r) => ({ valor: String(r.ordem), rotulo: `${r.ordem}. ${r.titulo}` }))} valor={String(ordem)} aoEscolher={(v) => setNaMao(Number(v))} />}
        <View style={{ gap: espaco.p }}>
          <Texto suave>{tr('O que você vê')}</Texto>
          <Pilulas opcoes={VISOES.filter((v) => v !== 'partitura' || minhasPartituras.length > 0).map((v) => ({ valor: v, rotulo: NOME_DA_VISAO[v] }))} valor={visao} aoEscolher={setVisao} />
        </View>
        <LerAnotacao musicaId={item?.musicaId} igrejaId={igrejaId} token={token} />
        {item?.recado && <Texto forte>{tr('Neste encontro: {0}', item.recado)}</Texto>}
        {item?.arranjo && <Texto forte>{tr('Arranjo só deste encontro:')}</Texto>}
        {item?.versao && <MapaEmFila mapa={item.versao.mapa} meus={meus} />}
        {item?.versao?.observacoes && <Texto>{item.versao.observacoes}</Texto>}
        {visao !== 'partitura' && <AbrirPartituras partituras={partituras.data?.itens.filter((p) => p.versaoId === item?.versao?.id) ?? []} igrejaId={igrejaId} token={token!} />}
        {pulsando !== ordem && metronomo}
        <LigarFundo tom={tomAgora} />
        {podeCapo && (visao === 'cifra' || visao === 'acordes') && (
          <View style={{ gap: espaco.p }}>
            <View style={estilos.linha}>
              <View style={{ flex: 1 }}><Texto suave={!ajuste} forte={!!ajuste}>{ajuste ? tr('Você está em {0}. O combinado é {1}.', tom, combinado) : tr('Mudou o tom na hora? Só muda neste aparelho.')}</Texto></View>
              <Redondo rotulo={tr('Descer meio tom')} texto="−" aoTocar={() => ajustar(ajuste - 1)} />
              <Redondo rotulo={tr('Subir meio tom')} texto="+" aoTocar={() => ajustar(ajuste + 1)} />
            </View>
            {!!ajuste && <View style={{ alignItems: 'flex-start' }}><Acao titulo={tr('Voltar para {0}', combinado)} aoTocar={() => ajustar(0)} /></View>}
          </View>
        )}
        <View style={estilos.folha} onLayout={(e) => { const { y, height } = e.nativeEvent.layout; topoDaFolha.current = y; fimDaFolha.current = y + height; }}>
          {visao === 'partitura'
            ? <VerPartitura key={item!.versao!.id} partituras={minhasPartituras} igrejaId={igrejaId} token={token!} />
            : letra
            ? <FolhaLetra letra={letra} tom={tomDaMao} escala={tamanho} destaque={destaque} aoDestacar={irPara} mudo ver={visao} />
            : <Texto>{tr('Esta música ainda não tem letra e cifra guardadas.')}</Texto>}
        </View>
        {letra && (visao === 'cifra' || visao === 'acordes') && <Capotraste letra={letra} tom={tom} casa={capo} aoMudar={setCasa} />}
        {visao !== 'letra' && <Espontaneo tom={tom} tomDaMao={tomDaMao} letra={letra ?? null} controle={[livre, setLivre]} />}
        {proxima && !seguindo && <Botao secundario titulo={tr('Próxima: {0}', proxima.titulo)} onPress={() => setNaMao(proxima.ordem)} />}
        <View style={{ alignItems: 'flex-start' }}><Acao titulo={tr('Pediram uma fora da lista?')} rotulo={tr('Abrir a cifra de uma música fora da lista')} aoTocar={() => router.push({ pathname: '/tocar', params: { igrejaId, culto: id } })} /></View>
        {Platform.OS === 'web' && <Texto suave>{tr('Tem pedal Bluetooth de virar página? Ele desce e sobe a cifra e, no fim, passa para a próxima música.')}</Texto>}
      </ScrollView>
    </View>
  );
}

function Cabecalho({ id, igrejaId }: { id: string; igrejaId: string }) {
  return <Stack.Screen options={{ headerShown: true, title: tr('Acompanhar'), headerLeft: () => <BotaoVoltar para={`/ensaio/${id}?igrejaId=${igrejaId}`} /> }} />;
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  barra: { paddingHorizontal: espaco.m, paddingVertical: espaco.p, gap: espaco.p, backgroundColor: cores.cartao, borderBottomWidth: 1, borderBottomColor: cores.linha },
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p },
  titulo: { fontFamily: fontes.titulo, fontSize: 20, color: cores.texto },
  tom: { minWidth: 48, height: 40, paddingHorizontal: espaco.p, borderRadius: 12, backgroundColor: cores.primaria, alignItems: 'center', justifyContent: 'center' },
  textoTom: { fontFamily: fontes.titulo, fontSize: 20, color: cores.sobrePrimaria },
  conteudo: { padding: espaco.m, gap: espaco.m, paddingBottom: 240, width: '100%', maxWidth: 900, alignSelf: 'center' },
  folha: { paddingLeft: 10 },
});
