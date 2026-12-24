import { tr } from '@/lib/idioma';
import { COMPASSOS, servicoDoLink, TEMAS, type DadosDoLink, type LinkMusica, type ParteMapa } from '@mgb/contratos';
import { useMutation } from '@tanstack/react-query';
import { useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { Campo } from '../campos';
import { Texto } from '../componentes';
import { Pilulas } from '../pilulas';
import { SeletorTom } from '../seletor-tom';
import { cores, espaco, fontes, raio } from '../tema';
import { bpmDosToques, BUSCAS, duracaoDoMapa, duracaoTexto, lerBpm, lerDuracao, NOME_SERVICO, NOME_TEMA } from './dados';
import { EditorQuemToca } from './quem-toca';
import { EditorCena } from './editor-cena';
import { MarcarOuvindo } from './marcar-ouvindo';
import { aproveitar, lerMapaEscrito, mapaEscrito } from './mapa-da-cifra';
import { PreviaLuz } from './previa-luz';
import { lerMomento, mapaComLinks, momentoTexto, semMomentos, videoDosLinks } from './trechos-do-video';
import type { RascunhoMusica, RascunhoVersao } from './rascunhos';

export * from './rascunhos';

export function Rotulo({ children }: { children: string }) {
  return <Text style={estilos.rotulo}>{children}</Text>;
}

/** Botão pequeno de contorno, para ações dentro do cartão. */
export function Acao({ titulo, aoTocar, alerta, rotulo }: { titulo: string; aoTocar: () => void; alerta?: boolean; rotulo?: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={rotulo ?? titulo} onPress={aoTocar} style={({ pressed }) => [estilos.acao, alerta && { backgroundColor: cores.alertaClaro }, pressed && { transform: [{ scale: 0.96 }] }]}>
      <Text style={[estilos.textoAcao, alerta && { color: cores.alerta }]}>{titulo}</Text>
    </Pressable>
  );
}

/** Ações lado a lado, que passam para a linha de baixo quando não cabem. */
export function Fila({ children }: { children: ReactNode }) {
  return <View style={estilos.filaDeAcoes}>{children}</View>;
}

/** Links da versão: tocar abre no serviço. */
export function Links({ links }: { links: LinkMusica[] }) {
  if (links.length === 0) return null;
  return (
    <View style={estilos.fila}>
      {links.map((l) => <Acao key={l.url} titulo={l.servico === 'outro' ? tr('Abrir link') : tr('Abrir no {0}', NOME_SERVICO[l.servico])} aoTocar={() => void Linking.openURL(l.url)} />)}
    </View>
  );
}

// ---------- Música ----------

const ORIGENS = ['Gravação de outro artista', 'Composição da igreja', 'Domínio público', 'Autorizada pelo autor'];

interface PropsMusica { valor: RascunhoMusica; aoMudar: (r: RascunhoMusica) => void }

export function CamposMusica({ valor, aoMudar }: PropsMusica) {
  return (
    <>
      <Rotulo>{tr('Título')}</Rotulo>
      <Campo value={valor.titulo} onChangeText={(titulo) => aoMudar({ ...valor, titulo })} placeholder={tr('Nome da música')} />
      <DetalhesMusica valor={valor} aoMudar={aoMudar} />
      <CampoOrigem valor={valor} aoMudar={aoMudar} />
    </>
  );
}

/** O que dá para deixar para depois: compositores, tom original e momento do culto. */
export function DetalhesMusica({ valor, aoMudar }: PropsMusica) {
  const por = (p: Partial<RascunhoMusica>) => aoMudar({ ...valor, ...p });
  return (
    <>
      <Rotulo>{tr('Quem compôs (separe por vírgula)')}</Rotulo>
      <Campo value={valor.autores} onChangeText={(autores) => por({ autores })} placeholder={tr('Compositores')} />
      <SeletorTom valor={valor.tom} aoMudar={(tom) => por({ tom })} rotulo={tr('Tom original')} />
      <Rotulo>{tr('Momento e assunto')}</Rotulo>
      <EscolherTemas valor={valor.temas} aoMudar={(temas) => por({ temas })} />
    </>
  );
}

/** Escolha rápida por toque em que mais de uma opção pode ficar marcada. */
export function EscolherVarios<T extends string>({ opcoes, valor, aoMudar }: { opcoes: { valor: T; rotulo: string }[]; valor: string[]; aoMudar: (v: string[]) => void }) {
  return (
    <View style={estilos.fila}>
      {opcoes.map((o) => {
        const ativo = valor.includes(o.valor);
        return (
          <Pressable key={o.valor} accessibilityRole="checkbox" aria-checked={ativo} style={[estilos.tema, ativo && estilos.temaAtivo]}
            onPress={() => aoMudar(ativo ? valor.filter((x) => x !== o.valor) : [...valor, o.valor])}>
            <Text style={[estilos.textoTema, ativo && { color: cores.sobrePrimaria }]}>{o.rotulo}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Momentos do culto e assuntos em que a música serve. Pode ser mais de um. */
export function EscolherTemas({ valor, aoMudar }: { valor: string[]; aoMudar: (temas: string[]) => void }) {
  return <EscolherVarios opcoes={TEMAS.map((t) => ({ valor: t, rotulo: NOME_TEMA[t] }))} valor={valor} aoMudar={aoMudar} />;
}

export function CampoOrigem({ valor, aoMudar }: PropsMusica) {
  const por = (p: Partial<RascunhoMusica>) => aoMudar({ ...valor, ...p });
  return (
    <>
      <Rotulo>{tr('De onde veio e quem liberou (obrigatório)')}</Rotulo>
      <Pilulas opcoes={ORIGENS.map((o) => ({ valor: o, rotulo: tr(o) }))} valor={ORIGENS.find((o) => valor.origem.startsWith(o)) ?? null}
        aoEscolher={(origem) => por({ origem })} />
      <Campo value={valor.origem} onChangeText={(origem) => por({ origem })} placeholder={tr('Autor, álbum… (se quiser)')} />
    </>
  );
}

// ---------- Versão ----------

const NOMES_VERSAO = ['Ao vivo', 'Estúdio', 'Acústica', 'Playback', 'Do nosso jeito'];
export const PARTES = ['Introdução', 'Verso', 'Pré-refrão', 'Refrão', 'Ponte', 'Instrumental', 'Ministração', 'Final'];

export function CamposVersao({ valor, aoMudar, token, termo, aoLerLink, resumido }: {
  valor: RascunhoVersao; aoMudar: (r: RascunhoVersao) => void; token: string;
  /** Texto da busca nos serviços (título e artista). */
  termo: string;
  aoLerLink?: (d: DadosDoLink) => void;
  /** Começa só com o essencial; o resto abre num toque. */
  resumido?: boolean;
}) {
  const por = (p: Partial<RascunhoVersao>) => aoMudar({ ...valor, ...p });
  const [tudo, setTudo] = useState(!resumido);
  return (
    <>
      <BuscaELinks links={valor.links} aoMudar={(links) => por({ links, mapa: mapaComLinks(valor.mapa, valor.links, links) })} token={token} termo={termo} aoLerLink={aoLerLink} />
      <Rotulo>{tr('Quem canta nesta versão')}</Rotulo>
      <Campo value={valor.interprete} onChangeText={(interprete) => por({ interprete })} placeholder={tr('Artista ou ministério da gravação')} />
      <Rotulo>{tr('Nome da versão')}</Rotulo>
      <Pilulas opcoes={NOMES_VERSAO.map((n) => ({ valor: n, rotulo: tr(n) }))} valor={valor.nome} aoEscolher={(nome) => por({ nome })} />
      <Campo value={valor.nome} onChangeText={(nome) => por({ nome })} placeholder={tr('Ou escreva: Ao vivo 2024…')} />
      <SeletorTom valor={valor.tom} aoMudar={(tom) => por({ tom })} rotulo={tr('Tom desta versão')} />
      {tudo ? <DetalhesVersao valor={valor} por={por} /> : <Acao titulo={tr('Andamento, compasso, duração e mapa')} aoTocar={() => setTudo(true)} />}
    </>
  );
}

function DetalhesVersao({ valor, por }: { valor: RascunhoVersao; por: (p: Partial<RascunhoVersao>) => void }) {
  return (
    <>
      <Rotulo>{tr('Andamento (BPM)')}</Rotulo>
      <CampoBpm valor={valor.bpm} aoMudar={(bpm) => por({ bpm })} />
      <Rotulo>{tr('Compasso')}</Rotulo>
      <Pilulas opcoes={COMPASSOS.map((c) => ({ valor: c as string, rotulo: c }))} valor={valor.compasso}
        aoEscolher={(c) => por({ compasso: c === valor.compasso ? null : c })} />
      <Rotulo>{tr('Duração')}</Rotulo>
      <Campo value={valor.duracao} onChangeText={(duracao) => por({ duracao })} placeholder="5:12" keyboardType="numbers-and-punctuation" />
      {lerDuracao(valor.duracao) === undefined && <Aviso>{tr('Use minutos e segundos, como 5:12.')}</Aviso>}
      <Rotulo>{tr('Mapa da canção')}</Rotulo>
      <EditorMapa mapa={valor.mapa} temVideo={videoDosLinks(valor.links) !== null} bpm={lerBpm(valor.bpm) ?? null} compasso={valor.compasso} aoMudar={(mapa) => por({ mapa })} />
      <Rotulo>{tr('Observações para a banda')}</Rotulo>
      <Campo value={valor.observacoes} onChangeText={(observacoes) => por({ observacoes })} multiline placeholder={tr('Entrada só com violão, sobe um tom no fim…')} />
    </>
  );
}

/** Só o Android oferece um app instalado pelo navegador na lista de Compartilhar. */
const NO_ANDROID = Platform.OS === 'web' && typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);

/** O navegador deixa ler o que foi copiado; o iPhone mostra um aviso de "Colar" antes. */
const PODE_COLAR = Platform.OS === 'web' && typeof navigator !== 'undefined' && typeof navigator.clipboard?.readText === 'function';

/** Busca nos sites e links colados. Com `aoLerLink`, lê o nome e o artista do link. */
export function BuscaELinks({ links, aoMudar, token, termo, aoLerLink }: {
  links: string[]; aoMudar: (l: string[]) => void; token: string; termo: string; aoLerLink?: (d: DadosDoLink) => void;
}) {
  const [texto, setTexto] = useState('');
  const [erro, setErro] = useState('');
  const ler = useMutation({ mutationFn: (url: string) => api.lerLink(token, url), onSuccess: aoLerLink });

  const adicionar = (bruto: string) => {
    // O compartilhar do celular costuma mandar "Ouça esta música: https://…".
    const url = /https:\/\/\S+/.exec(bruto)?.[0] ?? bruto.trim();
    if (!url) return;
    if (!servicoDoLink(url)) return setErro(tr('Cole o endereço completo, começando com https://'));
    if (links.length >= 8) return setErro(tr('Cabem até 8 links por versão.'));
    setErro('');
    setTexto('');
    if (links.includes(url)) return;
    aoMudar([...links, url]);
    if (aoLerLink) ler.mutate(url);
  };

  const colar = async () => {
    const copiado = await navigator.clipboard.readText().catch(() => null);
    if (copiado === null) return setErro(tr('O navegador não deixou ler o que você copiou. Toque no campo e cole.'));
    if (!/https:\/\//.test(copiado)) return setErro(tr('O que você copiou não é um link. No site, toque em Compartilhar e em Copiar link.'));
    adicionar(copiado);
  };

  return (
    <>
      <Rotulo>{tr('Procurar nos sites')}</Rotulo>
      <View style={estilos.fila}>
        {BUSCAS.map((b) => (
          <Acao key={b.servico} titulo={NOME_SERVICO[b.servico]} aoTocar={() => {
            if (!termo.trim()) return setErro(tr('Escreva o título primeiro.'));
            setErro('');
            void Linking.openURL(b.endereco(termo.trim()));
          }} />
        ))}
      </View>
      <Texto suave>{tr('Abre a busca em outra aba. Achou a versão certa? Copie o link e cole aqui.{0}', NO_ANDROID ? tr(' Com o app instalado na tela inicial, também dá para tocar em Compartilhar e escolher MyGospelBand.') : '')}</Texto>
      <View style={estilos.linha}>
        <View style={{ flex: 1 }}>
          <Campo value={texto} placeholder="https://…" autoCapitalize="none" autoCorrect={false} keyboardType="url" accessibilityLabel={tr('Link da música')}
            onSubmitEditing={() => adicionar(texto)}
            onChangeText={(t) => (t.length - texto.length > 10 && /https:\/\//.test(t) ? adicionar(t) : setTexto(t))} />
        </View>
        {!texto && PODE_COLAR && <Acao titulo={tr('Colar')} rotulo={tr('Colar o link copiado')} aoTocar={() => void colar()} />}
        {!!texto && <Acao titulo={tr('Adicionar')} aoTocar={() => adicionar(texto)} />}
        {ler.isPending && <ActivityIndicator color={cores.primaria} />}
      </View>
      {!!erro && <Aviso>{erro}</Aviso>}
      {links.map((l) => (
        <View key={l} style={estilos.linha}>
          <Text style={estilos.servico}>{NOME_SERVICO[servicoDoLink(l) ?? 'outro']}</Text>
          <Text style={estilos.url} numberOfLines={1}>{l.replace(/^https:\/\/(www\.)?/, '')}</Text>
          <Redondo rotulo={tr('Tirar o link {0}', l)} texto="✕" alerta aoTocar={() => aoMudar(links.filter((x) => x !== l))} />
        </View>
      ))}
    </>
  );
}

/** Andamento digitado ou tirado dos toques no ritmo da música. */
export function CampoBpm({ valor, aoMudar }: { valor: string; aoMudar: (v: string) => void }) {
  const toques = useRef<number[]>([]);
  const tocar = () => {
    const agora = Date.now();
    const ultimo = toques.current[toques.current.length - 1];
    // Parou por mais de 2 s: começa uma contagem nova.
    toques.current = ultimo && agora - ultimo < 2000 ? [...toques.current, agora].slice(-8) : [agora];
    const bpm = bpmDosToques(toques.current);
    if (bpm) aoMudar(String(bpm));
  };
  return (
    <>
      <View style={estilos.linha}>
        <View style={{ width: 110 }}><Campo accessibilityLabel={tr('Andamento em BPM')} value={valor} onChangeText={aoMudar} placeholder="72" keyboardType="number-pad" /></View>
        <Acao titulo={tr('Toque no ritmo')} aoTocar={tocar} />
      </View>
      {lerBpm(valor) === undefined && <Aviso>{tr('O andamento vai de 30 a 300.')}</Aviso>}
    </>
  );
}

function EditorMapa({ mapa, temVideo, bpm, compasso, aoMudar }: { mapa: ParteMapa[]; temVideo: boolean; bpm: number | null; compasso: string | null; aoMudar: (m: ParteMapa[]) => void }) {
  const [previa, setPrevia] = useState(false);
  const [escrito, setEscrito] = useState<string | null>(null);
  const lido = lerMapaEscrito(escrito ?? '');
  const duracao = duracaoDoMapa(mapa, bpm, compasso);
  const trocar = (n: number, p: Partial<ParteMapa>) => aoMudar(mapa.map((x, k) => (k === n ? { ...x, ...p } : x)));
  return (
    <>
      {/* Antes da lista: ela cresce a cada toque e empurraria os botões para longe do dedo. */}
      {temVideo && <MarcarOuvindo mapa={mapa} partes={PARTES} maximo={40} aoMudar={aoMudar} />}
      {mapa.map((p, n) => (
        <View key={n} style={estilos.parte}>
          <View style={estilos.linha}>
            <Text style={[estilos.textoAcao, { flex: 1 }]}>{`${n + 1}. ${p.parte}`}</Text>
            <Redondo rotulo={tr('Menos vezes: {0}', p.parte)} texto="−" aoTocar={() => trocar(n, { vezes: Math.max(1, p.vezes - 1) })} />
            <Text style={estilos.vezes}>{tr('{0}x', p.vezes)}</Text>
            <Redondo rotulo={tr('Mais vezes: {0}', p.parte)} texto="+" aoTocar={() => trocar(n, { vezes: Math.min(16, p.vezes + 1) })} />
            <Redondo rotulo={tr('Subir {0}', p.parte)} texto="↑" aoTocar={() => aoMudar(mover(mapa, n, n - 1))} />
            <Redondo rotulo={tr('Tirar {0}', p.parte)} texto="✕" alerta aoTocar={() => aoMudar(mapa.filter((_, k) => k !== n))} />
          </View>
          <View style={estilos.linha}>
            <View style={{ width: 72 }}>
              <Campo value={p.compassos ? String(p.compassos) : ''} maxLength={2} keyboardType="number-pad" placeholder="–" accessibilityLabel={tr('Compassos: {0}', p.parte)}
                onChangeText={(t) => { const c = Number(t.replace(/\D/g, '')); trocar(n, { compassos: c ? Math.min(64, c) : undefined }); }} />
            </View>
            <View style={{ flex: 1 }}><Texto suave>{p.vezes > 1 ? tr('compassos em cada vez') : tr('compassos')}</Texto></View>
            {mapa.length < 40 && <Acao titulo={tr('Repetir no fim')} rotulo={tr('Pôr {0} de novo no fim', p.parte)} aoTocar={() => aoMudar([...mapa, ...semMomentos([p])])} />}
          </View>
          {temVideo && <MomentoNoVideo parte={p} aoMudar={(noVideo) => trocar(n, { noVideo })} />}
          <Campo value={p.observacao ?? ''} maxLength={120} onChangeText={(observacao) => trocar(n, { observacao })} placeholder={tr('Dinâmica: bem baixo, cresce…')} />
          <EditorQuemToca parte={p} aoMudar={(tocam) => trocar(n, { tocam })} />
          <EditorCena parte={p} bpm={bpm} aoMudar={(cena) => trocar(n, { cena })} />
        </View>
      ))}
      <Texto suave>{tr('Toque nas partes na ordem em que a banda toca. Não precisa de letra. Com os compassos de cada parte, o músico treina a música inteira.')}</Texto>
      {duracao !== null && <Texto suave>{tr('Pelo mapa, a música dura {0}. Compare com a gravação.', duracaoTexto(duracao))}</Texto>}
      <View style={estilos.fila}>
        {PARTES.map((parte) => <Acao key={parte} titulo={`+ ${tr(parte)}`} aoTocar={() => { if (mapa.length < 40) aoMudar([...mapa, { parte, vezes: 1 }]); }} />)}
      </View>
      {escrito === null ? <Acao titulo={tr('Escrever o mapa de uma vez')} aoTocar={() => setEscrito('')} /> : (
        <>
          <Campo value={escrito} onChangeText={setEscrito} multiline accessibilityLabel={tr('Mapa escrito')} placeholder={tr('Intro, Verso, Refrão 2x, Ponte (só voz), Refrão 3x')} />
          {temVideo && <Texto suave>{tr('Dá para colar os capítulos do vídeo: “0:25 Verso”, um por linha.')}</Texto>}
          {lido.length > 0 && <Texto suave>{mapaEscrito(lido)}</Texto>}
          {mapa.length > 0 && lido.length > 0 && <Texto suave>{tr('Entra no lugar do mapa atual. As partes de mesmo nome guardam compassos, luz e quem toca.')}</Texto>}
          <View style={estilos.fila}>
            {lido.length > 0 && <Acao titulo={tr('Usar este mapa')} aoTocar={() => { aoMudar(aproveitar(lido, mapa)); setEscrito(null); }} />}
            <Acao titulo={tr('Fechar')} rotulo={tr('Fechar o mapa escrito')} aoTocar={() => setEscrito(null)} />
          </View>
        </>
      )}
      {mapa.length > 0 && <Acao titulo={previa ? tr('Fechar a prévia da luz') : tr('Ver a luz no palco')} aoTocar={() => setPrevia((v) => !v)} />}
      {previa && <PreviaLuz mapa={mapa} bpm={bpm} />}
    </>
  );
}

/** Em que ponto do vídeo da versão a parte começa. O que está pela metade ou errado não é guardado. */
function MomentoNoVideo({ parte, aoMudar }: { parte: ParteMapa; aoMudar: (s: number | undefined) => void }) {
  const [texto, setTexto] = useState<string | null>(null);
  const guardado = parte.noVideo === undefined ? '' : momentoTexto(parte.noVideo);
  return (
    <>
      <View style={estilos.linha}>
        <View style={{ width: 96 }}>
          <Campo value={texto ?? guardado} maxLength={7} placeholder="1:23" keyboardType="numbers-and-punctuation" accessibilityLabel={tr('Começo no vídeo: {0}', parte.parte)}
            onChangeText={(t) => { setTexto(t); aoMudar(lerMomento(t) ?? undefined); }} onBlur={() => { if (lerMomento(texto ?? '') !== undefined) setTexto(null); }} />
        </View>
        <View style={{ flex: 1 }}><Texto suave>{tr('começo no vídeo do YouTube')}</Texto></View>
      </View>
      {texto !== null && texto.length > 3 && lerMomento(texto) === undefined && <Aviso>{tr('Use minutos e segundos, como 1:23.')}</Aviso>}
    </>
  );
}

export function mover<T>(lista: T[], de: number, para: number): T[] {
  if (para < 0 || para >= lista.length) return lista;
  const copia = [...lista];
  copia.splice(para, 0, ...copia.splice(de, 1));
  return copia;
}

export function Redondo({ rotulo, texto, aoTocar, alerta }: { rotulo: string; texto: string; aoTocar: () => void; alerta?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={rotulo} onPress={aoTocar} hitSlop={4} style={estilos.redondo}>
      <Text style={[estilos.textoRedondo, alerta && { color: cores.alerta }]}>{texto}</Text>
    </Pressable>
  );
}

export function Aviso({ children }: { children: ReactNode }) {
  return <Text style={estilos.aviso}>{children}</Text>;
}

const estilos = StyleSheet.create({
  rotulo: { fontFamily: fontes.titulo, fontSize: 15, color: cores.texto, marginTop: espaco.p },
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p },
  acao: { maxWidth: '100%', borderRadius: raio.pilula, paddingHorizontal: 14, minHeight: 40, justifyContent: 'center', backgroundColor: cores.primariaFundo },
  filaDeAcoes: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  textoAcao: { fontFamily: fontes.textoForte, fontSize: 14, color: cores.primariaTexto },
  tema: { borderWidth: 2, borderColor: cores.campoBorda, borderRadius: raio.pilula, paddingHorizontal: 12, minHeight: 38, justifyContent: 'center', backgroundColor: cores.cartao },
  temaAtivo: { backgroundColor: cores.primaria, borderColor: cores.primaria },
  textoTema: { fontFamily: fontes.textoForte, fontSize: 13, color: cores.texto },
  servico: { fontFamily: fontes.textoForte, fontSize: 13, color: cores.primariaTexto },
  url: { flex: 1, fontFamily: fontes.texto, fontSize: 13, color: cores.textoSuave },
  parte: { gap: 6, padding: espaco.p, borderRadius: 16, backgroundColor: cores.primariaFundo },
  vezes: { fontFamily: fontes.titulo, color: cores.texto, minWidth: 26, textAlign: 'center' },
  redondo: { width: 36, height: 36, borderRadius: 18, backgroundColor: cores.neutroSuave, alignItems: 'center', justifyContent: 'center' },
  textoRedondo: { fontFamily: fontes.textoForte, color: cores.texto, fontSize: 15 },
  aviso: { fontFamily: fontes.textoMedio, color: cores.alerta, fontSize: 13 },
});
