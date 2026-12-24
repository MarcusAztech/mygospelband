import { tr } from '@/lib/idioma';
import { comecarAndamento, irParaParte, partesDoAndamento, segurarParte, type Andamento } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { CartaoFaixas } from '@/lib/banda/cartao-faixas';
import { useFaixas, useTocarFaixas } from '@/lib/banda/usar-faixas';
import { PainelDaBanda, rotuloDaParte } from '@/lib/banda/painel';
import { SinalDaBanda } from '@/lib/banda/sinal';
import { ADIANTA_MAXIMO, liberarSom, usePrefsGuia, useSomGuia } from '@/lib/banda/som-guia';
import { useTemVoz } from '@/lib/banda/voz-aparelho';
import { relogioDaBanda, relogioSolo, useBanda, useLugar } from '@/lib/banda/usar-banda';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { Acao, Aviso, Fila, Redondo } from '@/lib/musicas/campos-musica';
import { duracaoDoMapa } from '@/lib/musicas/dados';
import { useTelaAcesa } from '@/lib/musicas/tela-telao';
import { Pilulas } from '@/lib/pilulas';
import { useSessao } from '@/lib/sessao';
import { cores, espaco, fontes } from '@/lib/tema';
import { BotaoVoltar } from '@/lib/voltar';

type Modo = 'solo' | 'banda';

/** Faixa guia das músicas do culto: conta, marca o tempo e avisa a próxima parte, só aqui ou para a banda toda. */
export default function Guia() {
  const { id, igrejaId, musica } = useLocalSearchParams<{ id: string; igrejaId: string; musica?: string }>();
  const { token } = useSessao();
  const router = useRouter();
  const cultos = useQuery({ queryKey: ['cultos', igrejaId], queryFn: () => api.cultos(token!, igrejaId), enabled: !!token });
  const conta = useQuery({ queryKey: ['eu', token], queryFn: () => api.eu(token!), enabled: !!token });
  const eu = conta.data && { id: conta.data.usuario.id, nome: conta.data.usuario.nome };
  const repertorio = cultos.data?.itens.find((c) => c.id === id)?.repertorio ?? [];

  const banda = useBanda({ token, igrejaId, cultoId: id, eu });
  const lugarDaBanda = useLugar(banda.andamento, relogioDaBanda);
  const bandaTocando = !!lugarDaBanda && lugarDaBanda.fase !== 'fim';
  const [escolhido, setModo] = useState<Modo | null>(null);
  // Se a banda já começou, quem abre a tela entra junto.
  const modo = escolhido ?? (bandaTocando ? 'banda' : 'solo');
  const [solo, setSolo] = useState<Andamento | null>(null);
  const lugarSolo = useLugar(solo, relogioSolo);

  const naBanda = modo === 'banda';
  const relogio = naBanda ? relogioDaBanda : relogioSolo;
  const andamento = naBanda ? banda.andamento : solo;
  const lugar = naBanda ? lugarDaBanda : lugarSolo;
  const tocando = !!andamento && !!lugar && lugar.fase !== 'fim';
  const mandar = (a: Andamento | null) => { liberarSom(); if (naBanda) banda.comandar(a); else setSolo(a); };

  // Outra pessoa está no comando: os botões só aparecem para quem pedir, para ninguém parar a banda sem querer.
  const [assumi, setAssumi] = useState(false);
  const deOutro = naBanda && tocando && !!banda.por && banda.por.id !== eu?.id;
  useEffect(() => { if (!deOutro) setAssumi(false); }, [deOutro]);
  const comando = !deOutro || assumi;

  const [ordem, setOrdem] = useState(musica ? Number(musica) : null);
  const [de, setDe] = useState(0);
  const item = repertorio.find((r) => r.ordem === (tocando ? andamento.musica : ordem)) ?? repertorio[0];
  const escolher = (o: number) => { setOrdem(o); setDe(0); };
  // Acabou: deixa a próxima pronta, mas quem começa é sempre a pessoa.
  const acabou = lugar?.fase === 'fim' ? andamento?.musica : undefined;
  useEffect(() => {
    if (acabou === undefined) return;
    const i = repertorio.findIndex((r) => r.ordem === acabou);
    setOrdem((repertorio[i + 1] ?? repertorio[i])?.ordem ?? null);
    setDe(0);
    // Só quando a música acaba.
  }, [acabou]);

  const [prefs, mudarPrefs] = usePrefsGuia();
  const temVoz = useTemVoz();
  // Quem só abriu a tela para acompanhar precisa tocar em algo antes de o navegador soltar o som.
  const [ouvindo, setOuvindo] = useState(false);
  useSomGuia(tocando ? andamento : null, relogio, ouvindo);
  const faixas = useFaixas(eu?.id, item?.versao?.id);
  useTocarFaixas(tocando ? andamento : null, relogio, { ...faixas, ligado: ouvindo, dividir: prefs.dividir, adianta: prefs.adianta });
  useTelaAcesa();

  const partes = item?.versao ? partesDoAndamento(item.versao.mapa) : [];
  const semCompassos = partes.some((p) => p.compassos === null);
  const espera = naBanda && banda.erro === null ? tr('Acertando o relógio…') : faixas.abrindo ? tr('Preparando as faixas…') : null;
  const comecar = () => {
    const a = item && comecarAndamento(item, de, relogio.agora());
    if (a) { setOuvindo(true); mandar(a); }
  };
  const mudar = (novo: Andamento | null) => { if (novo) mandar(novo); };
  const parteAtual = tocando ? andamento.partes[lugar.parte] : undefined;
  const alvo = tocando && lugar.fase === 'tocando' && !andamento.segurar && lugar.compassos !== null ? lugar.depois : null;
  const semTamanho = tocando && lugar.fase === 'tocando' && lugar.compassos === null;

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Faixa guia'), headerLeft: () => <BotaoVoltar para={`/ensaio/${id}?igrejaId=${igrejaId}`} /> }} />
      {!token && <Cartao titulo={tr('Faixa guia')}><Texto>{tr('Entre com seu e-mail para usar a faixa guia.')}</Texto></Cartao>}
      {!!token && cultos.isPending && <ActivityIndicator color={cores.primaria} />}
      {cultos.isError && <Aviso>{tr('Não consegui carregar o repertório.')}</Aviso>}
      {cultos.data && !item && <Cartao titulo={tr('Faixa guia')}><Texto>{tr('Repertório ainda não definido.')}</Texto></Cartao>}
      {item && (
        <>
          <Cartao titulo={tocando ? andamento.titulo : tr('Faixa guia')}>
            {naBanda && <SinalDaBanda token={token} igrejaId={igrejaId} cultoId={id} mapa={item.versao?.mapa ?? []} tom={item.tom} />}
            {!tocando && repertorio.length > 1 && <Pilulas opcoes={repertorio.map((r) => ({ valor: String(r.ordem), rotulo: `${r.ordem}. ${r.titulo}` }))} valor={String(item.ordem)} aoEscolher={(v) => escolher(Number(v))} />}
            {!tocando && repertorio.length === 1 && <Texto forte>{item.titulo}</Texto>}
            {tocando
              ? <PainelDaBanda andamento={andamento} lugar={lugar} />
              : item.versao?.bpm && <Texto suave>{tr('{0} BPM · {1}{2}', item.versao.bpm, item.versao.compasso ?? '4/4', item.tom ? tr(' · tom {0}', item.tom) : '')}</Texto>}

            {!tocando && (
              <Pilulas opcoes={[{ valor: 'solo', rotulo: tr('Só neste aparelho') }, { valor: 'banda', rotulo: tr('Para a banda toda') }]} valor={modo} aoEscolher={(m) => setModo(m)} />
            )}
            {naBanda && !tocando && <Texto suave>{tr('Todos que abrirem "Acompanhar no culto" ou esta tela contam juntos.')}</Texto>}
            {naBanda && banda.semInternet && <Aviso>{tocando ? tr('Sem internet. Este aparelho segue contando sozinho; o que você mudar chega aos outros quando ela voltar.') : tr('Sem internet. Para tocar agora, use "Só neste aparelho".')}</Aviso>}
            {naBanda && banda.recusa && <Aviso>{tr('Não consegui mandar para a banda. {0}', banda.recusa)}</Aviso>}
            {deOutro && <Texto suave>{tr('Quem comanda: {0}', banda.por!.nome.split(' ')[0])}</Texto>}

            {!item.versao?.bpm && !tocando
              ? (
                <>
                  <Texto>{tr('Falta o BPM desta música. Sem ele, não dá para marcar o tempo.')}</Texto>
                  <Acao titulo={tr('Abrir a música')} aoTocar={() => router.push({ pathname: '/musica/[id]', params: { id: item.musicaId, igrejaId } })} />
                </>
              )
              : !tocando
                ? <Botao titulo={espera ?? (de > 0 ? tr('Começar em {0}', rotuloDaParte(partes[de]!)) : tr('Começar'))} desabilitado={!!espera} onPress={comecar} />
                : comando
                  ? <Botao secundario titulo={naBanda ? tr('Parar a banda') : tr('Parar')} onPress={() => mandar(null)} />
                  : <Acao titulo={tr('Assumir o comando')} aoTocar={() => setAssumi(true)} />}
            {tocando && !ouvindo && <Botao titulo={tr('Ouvir o guia neste aparelho')} onPress={() => { liberarSom(); setOuvindo(true); }} />}
          </Cartao>

          {item.versao?.bpm && (tocando ? comando : true) && (tocando ? andamento.partes : partes).length > 1 && (
            <Cartao titulo={tocando ? tr('Qual parte vem depois') : tr('Começar em qual parte')}>
              {tocando && lugar.fase === 'tocando' && (
                <Fila>
                  {/* Parte sem tamanho já fica até alguém mandar seguir. */}
                  {!semTamanho && <Acao titulo={andamento.segurar ? tr('Soltar e seguir') : tr('Segurar {0}', parteAtual!.nome)} aoTocar={() => mudar(segurarParte(andamento, !andamento.segurar, relogio.agora()))} />}
                  {!semTamanho && <Acao titulo={tr('Repetir {0}', parteAtual!.nome)} aoTocar={() => mudar(irParaParte(andamento, lugar.parte, relogio.agora()))} />}
                  {semTamanho && lugar.parte + 1 < andamento.partes.length && (
                    <Acao titulo={tr('Seguir para {0}', rotuloDaParte(andamento.partes[lugar.parte + 1]!))} aoTocar={() => mudar(irParaParte(andamento, lugar.parte + 1, relogio.agora()))} />
                  )}
                </Fila>
              )}
              <Pilulas opcoes={(tocando ? andamento.partes : partes).map((p, i) => ({ valor: String(i), rotulo: rotuloDaParte(p) }))}
                valor={tocando ? (alvo === null ? null : String(alvo)) : String(de)}
                aoEscolher={(v) => (tocando ? mudar(irParaParte(andamento, Number(v), relogio.agora())) : setDe(Number(v)))} />
              <Texto suave>{!tocando ? (semCompassos ? tr('Parte sem número de compassos no mapa dura até você mandar seguir.') : tr('A contagem vem antes da parte escolhida.'))
                : tr('A parte escolhida entra quando a atual acabar. Se ela não tem tamanho no mapa, entra no próximo compasso.')}</Texto>
            </Cartao>
          )}

          {item.arranjo && <Texto suave>{tr('Esta música tem um arranjo só deste encontro. As faixas separadas precisam seguir a mesma ordem.')}</Texto>}
          {item.versao?.bpm && <CartaoFaixas f={faixas} tocando={tocando} mapaCompleto={!semCompassos} segundosDoMapa={duracaoDoMapa(item.versao.mapa, item.versao.bpm, item.versao.compasso)} dividir={prefs.dividir} aoDividir={(dividir) => mudarPrefs({ dividir })} />}

          <Cartao titulo={tr('O que ouvir neste aparelho')}>
            <View style={estilos.fila}>
              <Pilulas valor={prefs.clique ? 'clique' : null} aoEscolher={() => mudarPrefs({ clique: !prefs.clique })} opcoes={[{ valor: 'clique', rotulo: tr('{0} Clique', prefs.clique ? '✓' : '✕') }]} />
              {temVoz && !prefs.dividir && <Pilulas valor={prefs.voz ? 'voz' : null} aoEscolher={() => mudarPrefs({ voz: !prefs.voz })} opcoes={[{ valor: 'voz', rotulo: tr('{0} Voz que diz a próxima parte', prefs.voz ? '✓' : '✕') }]} />}
            </View>
            {!temVoz && <Texto suave>{tr('Este aparelho não tem voz em português. O clique e a tela funcionam igual.')}</Texto>}
            <View style={estilos.linha}>
              <View style={{ flex: 1 }}><Texto>{tr('Adiantar o som')}</Texto></View>
              <Redondo rotulo={tr('Adiantar menos')} texto="−" aoTocar={() => mudarPrefs({ adianta: Math.max(-ADIANTA_MAXIMO, prefs.adianta - 10) })} />
              <Text style={estilos.valor}>{tr('{0} ms', prefs.adianta)}</Text>
              <Redondo rotulo={tr('Adiantar mais')} texto="+" aoTocar={() => mudarPrefs({ adianta: Math.min(ADIANTA_MAXIMO, prefs.adianta + 10) })} />
            </View>
            <Texto suave>{tr('Use fone com fio: o sem fio atrasa. Se mesmo assim o clique chegar depois da luz da tela, adiante aqui.')}</Texto>
          </Cartao>
        </>
      )}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p },
  valor: { minWidth: 62, textAlign: 'center', fontFamily: fontes.textoForte, fontSize: 15, color: cores.texto },
});
