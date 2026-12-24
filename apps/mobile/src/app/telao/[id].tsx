import { tr } from '@/lib/idioma';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { rotuloDaParte } from '@/lib/banda/painel';
import { SinalDaBanda } from '@/lib/banda/sinal';
import { useTelaoDaBanda } from '@/lib/banda/usar-telao-da-banda';
import { Botao, Campo } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { avisoDaOrdem } from '@/lib/musicas/arranjo';
import { Acao, Aviso, Fila } from '@/lib/musicas/campos-musica';
import { ImagensDoTelao, useImagemTelao } from '@/lib/musicas/imagem-telao';
import { BRANCO, LetraNoTelao, PRETO, useCanalTelao, useTeclado, useTelaAcesa } from '@/lib/musicas/tela-telao';
import { blocosDoCulto, telaDoAviso, fundosDoTelao, telasDoCulto, vestir, type Comando, type TelaTelao, type VisualTelao } from '@/lib/musicas/telao';
import { useComandoRemoto } from '@/lib/musicas/telao-remoto';
import { gravarVisual, lerVisual } from '@/lib/musicas/visual-telao';
import { useIgreja } from '@/lib/igreja-atual';
import { Pilulas } from '@/lib/pilulas';
import { cores, espaco, fontes } from '@/lib/tema';
import { BotaoVoltar } from '@/lib/voltar';
import { pressionado } from '@/lib/acessivel';

/** Controle do telão: mostra o que está no ar e o que vem depois, e passa a letra. */
export default function Telao() {
  const { id, igrejaId } = useLocalSearchParams<{ id: string; igrejaId: string }>();
  const { token, igreja, lider } = useIgreja(igrejaId);
  const router = useRouter();
  // No meio do culto a internet pode cair: o que já foi carregado fica valendo.
  const cultos = useQuery({ queryKey: ['cultos', igrejaId], queryFn: () => api.cultos(token!, igrejaId), enabled: !!token });
  const letras = useQuery({ queryKey: ['letras-culto', igrejaId, id], queryFn: () => api.letrasDoCulto(token!, igrejaId, id), enabled: !!token });
  // Sem o roteiro, o telão segue só com as músicas.
  const roteiro = useQuery({ queryKey: ['roteiro', id], queryFn: () => api.roteiro(token!, igrejaId, id), enabled: !!token });
  const culto = cultos.data?.itens.find((c) => c.id === id);
  const telas = useMemo(() => (culto && letras.data && !roteiro.isPending ? telasDoCulto(culto.repertorio, letras.data.itens, roteiro.data?.momentos) : []), [culto, letras.data, roteiro.isPending, roteiro.data]);
  const [posicao, setPosicao] = useState(0);
  const [aviso, setAviso] = useState('');
  /** Aviso escrito na hora: fica no ar por cima do culto até alguém passar a tela. */
  const [avulso, setAvulso] = useState<TelaTelao | null>(null);
  const [apagado, setApagado] = useState(false);
  const [cheia, setCheia] = useState(false);
  const [remoto, setRemoto] = useState(false);
  const [largura, setLargura] = useState(0);
  const n = Math.min(posicao, Math.max(0, telas.length - 1));
  const [visual, setVisual] = useState(lerVisual);
  const mudarVisual = (v: VisualTelao) => { setVisual(v); gravarVisual(v); };
  const corIgreja = igreja?.cor;
  const crua = apagado ? null : avulso ?? telas[n] ?? null;
  const noAr = useMemo(() => crua && vestir(crua, visual, corIgreja), [crua, visual, corIgreja]);

  const imagem = useImagemTelao(token, igrejaId, noAr);

  // Um aviso no ar ou a tela apagada ficam como estão: a letra anda por baixo.
  const banda = useTelaoDaBanda({ token, igrejaId, cultoId: id }, telas, setPosicao);
  const irPara = (i: number) => { banda.pegar(); andar(i); };
  const andar = (i: number) => { setPosicao(Math.max(0, Math.min(telas.length - 1, i))); setAvulso(null); setApagado(false); };
  // Com um aviso no ar, passar volta para o ponto do culto em que estava.
  const passar = (passo: number) => (avulso ? andar(n) : irPara(n + passo));
  const comando = (c: Comando) => {
    if (c === 'proxima') passar(1);
    else if (c === 'anterior') passar(-1);
    else if (c === 'apagar') setApagado((a) => !a);
    else setCheia(false);
  };
  const enviar = useCanalTelao(id, (r) => {
    if (r.tipo === 'cheguei') enviar({ tipo: 'tela', tela: noAr });
    if (r.tipo === 'comando') comando(r.comando);
  });
  useEffect(() => { enviar({ tipo: 'tela', tela: noAr }); }, [noAr]);
  const semProjetor = useComandoRemoto({ token, igrejaId, cultoId: id }, remoto && telas.length > 0, noAr);
  useTeclado(comando);
  useTelaAcesa();

  const semLetra = telas.filter((t) => t.abertura && !telas.some((o) => o.musica === t.musica && !o.abertura));
  const avisoDa = (musica: number) => avisoDaOrdem(letras.data?.itens.find((l) => l.versaoId === culto?.repertorio.find((r) => r.ordem === musica)?.versao?.id)?.foraDoArranjo);
  const depois = telas[n + 1];
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Telão'), headerLeft: () => <BotaoVoltar para="/ministerio" /> }} />
      {!token && <Cartao titulo={tr('Telão')}><Texto>{tr('Entre com seu e-mail para abrir o telão.')}</Texto></Cartao>}
      {!!token && (cultos.isPending || letras.isPending || roteiro.isPending) && <ActivityIndicator color={cores.primaria} />}
      {(cultos.isError || letras.isError) && telas.length === 0 && <Aviso>{tr('Não consegui carregar as letras do culto.')}</Aviso>}
      {culto && letras.data && !roteiro.isPending && telas.length === 0 && <Cartao titulo={tr('Telão')}><Texto>{tr('Repertório ainda não definido.')}</Texto></Cartao>}
      {telas.length > 0 && (
        <>
          <Cartao titulo={tr('No ar')}>
            <SinalDaBanda token={token} igrejaId={igrejaId} cultoId={id} />
            <View accessibilityLabel={tr('No ar agora')} style={estilos.previa} onLayout={(e) => setLargura(e.nativeEvent.layout.width)}>
              {largura > 0 && <LetraNoTelao tela={noAr} imagem={imagem} largura={largura} altura={(largura * 9) / 16} />}
            </View>
            <Texto suave>{apagado ? tr('Tela apagada') : avulso ? tr('Aviso no ar. Depois: {0}', telas[n]!.linhas[0]) : depois ? tr('Depois: {0}', depois.linhas[0]) : tr('Esta é a última tela')}</Texto>
            <View style={estilos.fila}>
              <View style={{ flex: 1 }}><Botao secundario titulo={tr('Anterior')} onPress={() => passar(-1)} desabilitado={n === 0 && !avulso} /></View>
              <View style={{ flex: 1 }}><Botao titulo={avulso ? tr('Tirar o aviso') : tr('Próxima')} onPress={() => passar(1)} desabilitado={!depois && !avulso} /></View>
            </View>
            <Fila>
              <Acao titulo={apagado ? tr('Acender a tela') : tr('Apagar a tela')} aoTocar={() => setApagado((a) => !a)} />
              {Platform.OS === 'web' && <Acao titulo={tr('Abrir a janela do projetor')} aoTocar={() => { window.open(`/telao/saida?culto=${id}&igrejaId=${igrejaId}`, `mgb-telao-${id}`, 'popup,width=960,height=540'); }} />}
              {Platform.OS === 'web' && <Acao titulo={tr('Abrir a tela do palco')} rotulo={tr('Abrir a tela do palco, com os acordes, para a banda')} aoTocar={() => { window.open(`/telao/palco?culto=${id}&igrejaId=${igrejaId}`, `mgb-palco-${id}`, 'popup,width=960,height=540'); }} />}
              <Acao titulo={remoto ? tr('Parar de transmitir') : tr('Transmitir para a banda e o projetor')} aoTocar={() => setRemoto((r) => !r)} />
              <Acao titulo={tr('Mostrar a letra nesta tela')} aoTocar={() => setCheia(true)} />
            </Fila>
            <Pilulas valor={banda.segue ? 'segue' : null} aoEscolher={() => banda.ligar(!banda.segue)} opcoes={[{ valor: 'segue', rotulo: tr('{0}A letra segue a faixa guia', banda.segue ? '✓ ' : '') }]} />
            {banda.segue && (banda.tocando
              ? banda.seguindo
                ? <Texto suave>{tr('Seguindo a banda em {0}{1}. Se você passar uma tela, a mão vale até a próxima música.', banda.tocando.titulo, banda.lugar && banda.lugar.fase !== 'fim' ? `, ${rotuloDaParte(banda.tocando.partes[banda.lugar.parte]!)}` : '')}</Texto>
                : <Fila><Acao titulo={tr('Voltar a seguir a banda')} aoTocar={banda.voltar} /></Fila>
              : <Texto suave>{tr('Quando alguém começar a música em "Para a banda toda", a letra passa sozinha. Funciona com as partes escritas na letra e os compassos no mapa.')}</Texto>)}
            {remoto && (semProjetor ? <Aviso>{tr('Sem internet. Quem acompanha segue na última tela e eu continuo tentando.')}</Aviso>
              : <Texto suave>{tr('A banda abre o ensaio deste culto e toca em "Acompanhar no culto". No computador do projetor, entre no app, abra este mesmo telão e toque em "Abrir a janela do projetor". Ele segue o que você passar aqui.')}</Texto>)}
            {Platform.OS === 'web' && <Texto suave>{tr('A tela do palco é para um monitor virado para a banda: mostra os acordes, o que vem depois, a hora e os recados de "Avisar a banda".')}</Texto>}
            {Platform.OS === 'web' && <Texto suave>{tr('Arraste a janela para o projetor e clique nela para usar a tela cheia. As setas do teclado e o passador de slides trocam a letra, e a tecla B apaga a tela.')}</Texto>}
          </Cartao>
          <Cartao titulo={tr('Aviso na hora')}>
            <Campo value={aviso} onChangeText={setAviso} multiline maxLength={140} placeholder={tr('Carro prata, farol aceso')} accessibilityLabel={tr('Texto do aviso')} style={{ minHeight: 64 }} />
            <Botao secundario titulo={tr('Mostrar no telão')} desabilitado={!aviso.trim()} onPress={() => { setAvulso(telaDoAviso(aviso)); setApagado(false); }} />
            <Texto suave>{tr('Versículos e avisos já combinados entram pelo roteiro do culto, no campo "No telão".')}</Texto>
          </Cartao>
          <Cartao titulo={tr('Aparência')}>
            <View style={[estilos.fila, { flexWrap: 'wrap' }]}>
              {fundosDoTelao(corIgreja).map((f) => (
                <Pressable key={f.id} accessibilityRole="button" accessibilityLabel={tr('Fundo: {0}', f.nome)} {...pressionado(f.id === visual.fundo)}
                  onPress={() => mudarVisual({ ...visual, fundo: f.id })} style={[estilos.fundo, { backgroundColor: f.cor }, f.id === visual.fundo && estilos.fundoAtivo]}>
                  <Text style={estilos.textoFundo}>{f.id === visual.fundo ? '✓' : tr('A')}</Text>
                </Pressable>
              ))}
            </View>
            {token && <ImagensDoTelao token={token} igrejaId={igrejaId} lider={lider} visual={visual} aoMudar={mudarVisual} />}
            <Acao titulo={visual.maiusculas ? tr('✓ Tudo em maiúsculas') : tr('Tudo em maiúsculas')} aoTocar={() => mudarVisual({ ...visual, maiusculas: !visual.maiusculas })} />
          </Cartao>
          {semLetra.length > 0 && <Texto suave>{tr('Sem letra guardada, só o título aparece: {0}.', semLetra.map((t) => t.titulo).join(', '))}</Texto>}
          {blocosDoCulto(telas).map((b) => (
            <Cartao key={b.telas[0]!.lugar} titulo={b.musica ? `${b.musica}. ${b.titulo}` : b.titulo}>
              {avisoDa(b.musica) && <Texto suave>{avisoDa(b.musica)}</Texto>}
              {b.telas.map(({ tela: t, lugar: i }) => (
                <Pressable key={i} accessibilityRole="button" {...pressionado(i === n && !avulso)} onPress={() => irPara(i)} style={[estilos.item, i === n && !avulso && estilos.itemAtivo]}>
                  <Text style={estilos.parte}>{t.abertura ? tr('Título') : t.parte ?? (t.musica ? tr('Letra') : tr('Texto'))}</Text>
                  <Text style={estilos.texto}>{t.linhas.join('\n')}</Text>
                </Pressable>
              ))}
              {semLetra.some((t) => t.musica === b.musica) && (
                <Acao titulo={tr('Escrever a letra')} aoTocar={() => router.push({ pathname: '/musica/[id]', params: { id: culto!.repertorio.find((r) => r.ordem === b.musica)!.musicaId, igrejaId } })} />
              )}
            </Cartao>
          ))}
        </>
      )}
      <Modal visible={cheia} animationType="none" supportedOrientations={['portrait', 'landscape']} onRequestClose={() => setCheia(false)}>
        <View style={{ flex: 1, backgroundColor: PRETO }}>
          <LetraNoTelao tela={noAr} imagem={imagem} />
          <View style={[StyleSheet.absoluteFill, { flexDirection: 'row' }]}>
            <Pressable accessibilityRole="button" accessibilityLabel={tr('Tela anterior')} style={{ flex: 1 }} onPress={() => passar(-1)} />
            <Pressable accessibilityRole="button" accessibilityLabel={tr('Próxima tela')} style={{ flex: 2 }} onPress={() => passar(1)} />
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={tr('Fechar o telão')} onPress={() => setCheia(false)} style={estilos.fechar}>
            <Text style={estilos.textoFechar}>✕</Text>
          </Pressable>
        </View>
      </Modal>
    </Tela>
  );
}

const estilos = StyleSheet.create({
  previa: { width: '100%', aspectRatio: 16 / 9, borderRadius: 12, overflow: 'hidden', backgroundColor: PRETO },
  fila: { flexDirection: 'row', gap: espaco.p },
  item: { padding: 12, borderRadius: 12, borderWidth: 2, borderColor: cores.primariaClara, gap: 2 },
  itemAtivo: { borderColor: cores.primaria, backgroundColor: cores.primariaFundo },
  fundo: { width: 52, height: 44, borderRadius: 12, borderWidth: 3, borderColor: cores.campoBorda, alignItems: 'center', justifyContent: 'center' },
  fundoAtivo: { borderColor: cores.primaria },
  textoFundo: { fontFamily: fontes.textoForte, fontSize: 16, color: BRANCO },
  parte: { fontFamily: fontes.textoForte, fontSize: 12, color: cores.primariaTexto },
  texto: { fontFamily: fontes.texto, fontSize: 15, lineHeight: 21, color: cores.texto },
  fechar: { position: 'absolute', top: 12, right: 12, width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: 0.35 },
  textoFechar: { color: BRANCO, fontSize: 22 },
});
