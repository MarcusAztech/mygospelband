import { COMPASSOS, servicoDoLink, TEMAS, type CriarMusicaIgreja, type DadosDoLink, type LinkMusica, type Musica, type ParteMapa, type SalvarMusica, type SalvarVersao, type VersaoMusica } from '@mgb/contratos';
import { useMutation } from '@tanstack/react-query';
import { useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { Campo } from '../campos';
import { Texto } from '../componentes';
import { Pilulas } from '../pilulas';
import { SeletorTom } from '../seletor-tom';
import { cores, espaco, fontes, raio } from '../tema';
import { bpmDosToques, BUSCAS, duracaoDoMapa, duracaoTexto, lerBpm, lerDuracao, NOME_SERVICO, NOME_TEMA } from './dados';
import { EditorCena } from './editor-cena';
import { PreviaLuz } from './previa-luz';

export function Rotulo({ children }: { children: string }) {
  return <Text style={estilos.rotulo}>{children}</Text>;
}

/** Botão pequeno de contorno, para ações dentro do cartão. */
export function Acao({ titulo, aoTocar, alerta, rotulo }: { titulo: string; aoTocar: () => void; alerta?: boolean; rotulo?: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={rotulo ?? titulo} onPress={aoTocar} style={[estilos.acao, alerta && { backgroundColor: cores.alertaClaro }]}>
      <Text style={[estilos.textoAcao, alerta && { color: cores.alerta }]}>{titulo}</Text>
    </Pressable>
  );
}

/** Links da versão: tocar abre no serviço. */
export function Links({ links }: { links: LinkMusica[] }) {
  if (links.length === 0) return null;
  return (
    <View style={estilos.fila}>
      {links.map((l) => <Acao key={l.url} titulo={`Abrir no ${NOME_SERVICO[l.servico]}`.replace('no Link', 'link')} aoTocar={() => void Linking.openURL(l.url)} />)}
    </View>
  );
}

// ---------- Música ----------

export interface RascunhoMusica { titulo: string; autores: string; tom: string; bpm: string; temas: string[]; origem: string }

export const musicaVazia: RascunhoMusica = { titulo: '', autores: '', tom: '', bpm: '', temas: [], origem: '' };

export const rascunhoDaMusica = (m: Musica): RascunhoMusica => ({
  titulo: m.titulo, autores: m.autores.join(', '), tom: m.tomOriginal ?? '', bpm: m.bpm ? String(m.bpm) : '', temas: m.temas, origem: m.origemDeclarada,
});

/** Nulo enquanto falta algo obrigatório ou algum campo está errado. */
export function paraMusica(r: RascunhoMusica): SalvarMusica | null {
  const bpm = lerBpm(r.bpm);
  if (!r.titulo.trim() || r.origem.trim().length < 3 || bpm === undefined) return null;
  return {
    titulo: r.titulo.trim(), autores: r.autores.split(',').map((a) => a.trim()).filter(Boolean), bpm,
    tomOriginal: r.tom || null, temas: r.temas as SalvarMusica['temas'], origemDeclarada: r.origem.trim(),
  };
}

const ORIGENS = ['Gravação de outro artista', 'Composição da igreja', 'Domínio público', 'Autorizada pelo autor'];

interface PropsMusica { valor: RascunhoMusica; aoMudar: (r: RascunhoMusica) => void }

export function CamposMusica({ valor, aoMudar }: PropsMusica) {
  return (
    <>
      <Rotulo>Título</Rotulo>
      <Campo value={valor.titulo} onChangeText={(titulo) => aoMudar({ ...valor, titulo })} placeholder="Nome da música" />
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
      <Rotulo>Quem compôs (separe por vírgula)</Rotulo>
      <Campo value={valor.autores} onChangeText={(autores) => por({ autores })} placeholder="Compositores" />
      <SeletorTom valor={valor.tom} aoMudar={(tom) => por({ tom })} rotulo="Tom original" />
      <Rotulo>Momento e assunto</Rotulo>
      <View style={estilos.fila}>
        {TEMAS.map((t) => {
          const ativo = valor.temas.includes(t);
          return (
            <Pressable key={t} accessibilityRole="checkbox" accessibilityState={{ checked: ativo }} style={[estilos.tema, ativo && estilos.temaAtivo]}
              onPress={() => por({ temas: ativo ? valor.temas.filter((x) => x !== t) : [...valor.temas, t] })}>
              <Text style={[estilos.textoTema, ativo && { color: cores.sobrePrimaria }]}>{NOME_TEMA[t]}</Text>
            </Pressable>
          );
        })}
      </View>
    </>
  );
}

export function CampoOrigem({ valor, aoMudar }: PropsMusica) {
  const por = (p: Partial<RascunhoMusica>) => aoMudar({ ...valor, ...p });
  return (
    <>
      <Rotulo>De onde veio e quem liberou (obrigatório)</Rotulo>
      <Pilulas opcoes={ORIGENS.map((o) => ({ valor: o, rotulo: o }))} valor={ORIGENS.find((o) => valor.origem.startsWith(o)) ?? null}
        aoEscolher={(origem) => por({ origem })} />
      <Campo value={valor.origem} onChangeText={(origem) => por({ origem })} placeholder="Detalhe, se quiser: nome do autor, álbum, autorização…" />
    </>
  );
}

// ---------- Versão ----------

export interface RascunhoVersao {
  nome: string; interprete: string; tom: string; bpm: string; compasso: string | null; duracao: string;
  links: string[]; mapa: ParteMapa[]; observacoes: string; principal: boolean;
}

export const versaoVazia: RascunhoVersao = {
  nome: '', interprete: '', tom: '', bpm: '', compasso: null, duracao: '', links: [], mapa: [], observacoes: '', principal: false,
};

export const rascunhoDaVersao = (v: VersaoMusica): RascunhoVersao => ({
  nome: v.nome, interprete: v.interprete ?? '', tom: v.tom ?? '', bpm: v.bpm ? String(v.bpm) : '', compasso: v.compasso,
  duracao: v.duracaoSegundos ? duracaoTexto(v.duracaoSegundos) : '', links: v.links.map((l) => l.url), mapa: v.mapa,
  observacoes: v.observacoes ?? '', principal: v.principal,
});

export function paraVersao(r: RascunhoVersao): SalvarVersao | null {
  const bpm = lerBpm(r.bpm);
  const duracaoSegundos = lerDuracao(r.duracao);
  if (bpm === undefined || duracaoSegundos === undefined) return null;
  return {
    nome: r.nome.trim() || r.interprete.trim().slice(0, 80) || 'Original', interprete: r.interprete.trim() || null, tom: r.tom || null, bpm,
    compasso: r.compasso as SalvarVersao['compasso'], duracaoSegundos, links: r.links,
    mapa: r.mapa.map((p) => ({ ...p, observacao: p.observacao?.trim() || undefined })), observacoes: r.observacoes.trim() || null, principal: r.principal,
  };
}

/** Música nova: junta a primeira versão só quando a pessoa contou algo sobre ela. */
export function paraMusicaNova(m: RascunhoMusica, v: RascunhoVersao): CriarMusicaIgreja | null {
  const musica = paraMusica(m);
  const versao = paraVersao(v);
  if (!musica || !versao) return null;
  const { principal: _p, ...dados } = versao;
  const contou = v.nome || v.interprete || v.tom || v.bpm || v.compasso || v.duracao || v.links.length || v.mapa.length || v.observacoes;
  return { ...musica, bpm: musica.bpm ?? versao.bpm, versao: contou ? dados : undefined };
}

const NOMES_VERSAO = ['Ao vivo', 'Estúdio', 'Acústica', 'Playback', 'Do nosso jeito'];
const PARTES = ['Introdução', 'Verso', 'Pré-refrão', 'Refrão', 'Ponte', 'Instrumental', 'Ministração', 'Final'];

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
      <BuscaELinks links={valor.links} aoMudar={(links) => por({ links })} token={token} termo={termo} aoLerLink={aoLerLink} />
      <Rotulo>Quem canta nesta versão</Rotulo>
      <Campo value={valor.interprete} onChangeText={(interprete) => por({ interprete })} placeholder="Artista ou ministério da gravação" />
      <Rotulo>Nome da versão</Rotulo>
      <Pilulas opcoes={NOMES_VERSAO.map((n) => ({ valor: n, rotulo: n }))} valor={valor.nome} aoEscolher={(nome) => por({ nome })} />
      <Campo value={valor.nome} onChangeText={(nome) => por({ nome })} placeholder="Ou escreva: Ao vivo 2024, Versão da ceia…" />
      <SeletorTom valor={valor.tom} aoMudar={(tom) => por({ tom })} rotulo="Tom desta versão" />
      {tudo ? <DetalhesVersao valor={valor} por={por} /> : <Acao titulo="Andamento, compasso, duração e mapa" aoTocar={() => setTudo(true)} />}
    </>
  );
}

function DetalhesVersao({ valor, por }: { valor: RascunhoVersao; por: (p: Partial<RascunhoVersao>) => void }) {
  return (
    <>
      <Rotulo>Andamento (BPM)</Rotulo>
      <CampoBpm valor={valor.bpm} aoMudar={(bpm) => por({ bpm })} />
      <Rotulo>Compasso</Rotulo>
      <Pilulas opcoes={COMPASSOS.map((c) => ({ valor: c as string, rotulo: c }))} valor={valor.compasso}
        aoEscolher={(c) => por({ compasso: c === valor.compasso ? null : c })} />
      <Rotulo>Duração</Rotulo>
      <Campo value={valor.duracao} onChangeText={(duracao) => por({ duracao })} placeholder="5:12" keyboardType="numbers-and-punctuation" />
      {lerDuracao(valor.duracao) === undefined && <Aviso>Use minutos e segundos, como 5:12.</Aviso>}
      <Rotulo>Mapa da canção</Rotulo>
      <EditorMapa mapa={valor.mapa} bpm={lerBpm(valor.bpm) ?? null} compasso={valor.compasso} aoMudar={(mapa) => por({ mapa })} />
      <Rotulo>Observações para a banda</Rotulo>
      <Campo value={valor.observacoes} onChangeText={(observacoes) => por({ observacoes })} multiline placeholder="Entrada só com violão, sobe um tom no fim…" />
    </>
  );
}

function BuscaELinks({ links, aoMudar, token, termo, aoLerLink }: {
  links: string[]; aoMudar: (l: string[]) => void; token: string; termo: string; aoLerLink?: (d: DadosDoLink) => void;
}) {
  const [texto, setTexto] = useState('');
  const [erro, setErro] = useState('');
  const ler = useMutation({ mutationFn: (url: string) => api.lerLink(token, url), onSuccess: aoLerLink });

  const adicionar = (bruto: string) => {
    // O compartilhar do celular costuma mandar "Ouça esta música: https://…".
    const url = /https:\/\/\S+/.exec(bruto)?.[0] ?? bruto.trim();
    if (!url) return;
    if (!servicoDoLink(url)) return setErro('Cole o endereço completo, começando com https://');
    if (links.length >= 8) return setErro('Cabem até 8 links por versão.');
    setErro('');
    setTexto('');
    if (links.includes(url)) return;
    aoMudar([...links, url]);
    if (aoLerLink) ler.mutate(url);
  };

  return (
    <>
      <Rotulo>Procurar nos sites</Rotulo>
      <View style={estilos.fila}>
        {BUSCAS.map((b) => (
          <Acao key={b.servico} titulo={NOME_SERVICO[b.servico]} aoTocar={() => {
            if (!termo.trim()) return setErro('Escreva o título primeiro.');
            setErro('');
            void Linking.openURL(b.endereco(termo.trim()));
          }} />
        ))}
      </View>
      <Texto suave>Abre a busca em outra aba. Achou a versão certa? Copie o link e cole aqui.</Texto>
      <View style={estilos.linha}>
        <View style={{ flex: 1 }}>
          <Campo value={texto} placeholder="https://…" autoCapitalize="none" autoCorrect={false} keyboardType="url" accessibilityLabel="Link da música"
            onSubmitEditing={() => adicionar(texto)}
            onChangeText={(t) => (t.length - texto.length > 10 && /https:\/\//.test(t) ? adicionar(t) : setTexto(t))} />
        </View>
        {!!texto && <Acao titulo="Adicionar" aoTocar={() => adicionar(texto)} />}
        {ler.isPending && <ActivityIndicator color={cores.primaria} />}
      </View>
      {!!erro && <Aviso>{erro}</Aviso>}
      {links.map((l) => (
        <View key={l} style={estilos.linha}>
          <Text style={estilos.servico}>{NOME_SERVICO[servicoDoLink(l) ?? 'outro']}</Text>
          <Text style={estilos.url} numberOfLines={1}>{l.replace(/^https:\/\/(www\.)?/, '')}</Text>
          <Redondo rotulo={`Tirar o link ${l}`} texto="✕" alerta aoTocar={() => aoMudar(links.filter((x) => x !== l))} />
        </View>
      ))}
    </>
  );
}

function CampoBpm({ valor, aoMudar }: { valor: string; aoMudar: (v: string) => void }) {
  const toques = useRef<number[]>([]);
  const tocar = () => {
    const agora = Date.now();
    const ultimo = toques.current.at(-1);
    // Parou por mais de 2 s: começa uma contagem nova.
    toques.current = ultimo && agora - ultimo < 2000 ? [...toques.current, agora].slice(-8) : [agora];
    const bpm = bpmDosToques(toques.current);
    if (bpm) aoMudar(String(bpm));
  };
  return (
    <>
      <View style={estilos.linha}>
        <View style={{ width: 110 }}><Campo value={valor} onChangeText={aoMudar} placeholder="72" keyboardType="number-pad" /></View>
        <Acao titulo="Toque no ritmo" aoTocar={tocar} />
      </View>
      {lerBpm(valor) === undefined && <Aviso>O andamento vai de 30 a 300.</Aviso>}
    </>
  );
}

function EditorMapa({ mapa, bpm, compasso, aoMudar }: { mapa: ParteMapa[]; bpm: number | null; compasso: string | null; aoMudar: (m: ParteMapa[]) => void }) {
  const [previa, setPrevia] = useState(false);
  const duracao = duracaoDoMapa(mapa, bpm, compasso);
  const trocar = (n: number, p: Partial<ParteMapa>) => aoMudar(mapa.map((x, k) => (k === n ? { ...x, ...p } : x)));
  return (
    <>
      {mapa.map((p, n) => (
        <View key={n} style={estilos.parte}>
          <View style={estilos.linha}>
            <Text style={[estilos.textoAcao, { flex: 1 }]}>{`${n + 1}. ${p.parte}`}</Text>
            <Redondo rotulo={`Menos vezes: ${p.parte}`} texto="−" aoTocar={() => trocar(n, { vezes: Math.max(1, p.vezes - 1) })} />
            <Text style={estilos.vezes}>{`${p.vezes}x`}</Text>
            <Redondo rotulo={`Mais vezes: ${p.parte}`} texto="+" aoTocar={() => trocar(n, { vezes: Math.min(16, p.vezes + 1) })} />
            <Redondo rotulo={`Subir ${p.parte}`} texto="↑" aoTocar={() => aoMudar(mover(mapa, n, n - 1))} />
            <Redondo rotulo={`Tirar ${p.parte}`} texto="✕" alerta aoTocar={() => aoMudar(mapa.filter((_, k) => k !== n))} />
          </View>
          <View style={estilos.linha}>
            <View style={{ width: 72 }}>
              <Campo value={p.compassos ? String(p.compassos) : ''} maxLength={2} keyboardType="number-pad" placeholder="–" accessibilityLabel={`Compassos: ${p.parte}`}
                onChangeText={(t) => { const c = Number(t.replace(/\D/g, '')); trocar(n, { compassos: c ? Math.min(64, c) : undefined }); }} />
            </View>
            <View style={{ flex: 1 }}><Texto suave>{p.vezes > 1 ? 'compassos em cada vez' : 'compassos'}</Texto></View>
          </View>
          <Campo value={p.observacao ?? ''} maxLength={120} onChangeText={(observacao) => trocar(n, { observacao })} placeholder="Dinâmica: só voz, cresce, todos…" />
          <EditorCena parte={p} bpm={bpm} aoMudar={(cena) => trocar(n, { cena })} />
        </View>
      ))}
      <Texto suave>Toque nas partes na ordem em que a banda toca. Não precisa de letra. Com os compassos de cada parte, o músico treina a música inteira.</Texto>
      {duracao !== null && <Texto suave>{`Pelo mapa, a música dura ${duracaoTexto(duracao)}. Compare com a gravação.`}</Texto>}
      <View style={estilos.fila}>
        {PARTES.map((parte) => <Acao key={parte} titulo={`+ ${parte}`} aoTocar={() => { if (mapa.length < 40) aoMudar([...mapa, { parte, vezes: 1 }]); }} />)}
      </View>
      {mapa.length > 0 && <Acao titulo={previa ? 'Fechar a prévia da luz' : 'Ver a luz no palco'} aoTocar={() => setPrevia((v) => !v)} />}
      {previa && <PreviaLuz mapa={mapa} bpm={bpm} />}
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
  acao: { borderRadius: raio.pilula, paddingHorizontal: 14, minHeight: 40, justifyContent: 'center', backgroundColor: cores.primariaFundo },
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
