import { tr } from '@/lib/idioma';
import type { Exercicio } from '@mgb/contratos';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Botao } from '../campos';
import { Texto } from '../componentes';
import { O_QUE_E_O_NUMERO } from '../musicas/desenho-acorde';
import { cores, fontes } from '../tema';
import { ajusteDe, alturaDe } from './altura';
import { avaliarSequencia, centsDaNota, nomeNota, notaDaCorda, type Toque } from './avaliacao';
import { Braco, casasPara, type Posicao } from './braco';
import { dedosDaMao, fraseDoDedo } from './dedo-da-nota';
import { Instrumento3D } from './em-3d/instrumento-3d';
import { casaDoIndicador, dedoEm, dedosDaForma, poseDasNotas, poseDoAcorde } from './em-3d/pose';
import { useInstrumentoDaTela } from './em-3d/qual-instrumento';
import { Medidor } from './medidor';
import { mapaDaSequencia } from './mapa';
import { MapaDeErros } from './mapa-de-erros';
import { conferirCorda, conferirForma, JANELA_DA_BATIDA_MS } from './cordas-modulo';
import { oQueVem } from './o-que-vem';
import { useMidi } from './midi';
import { useEscuta } from './microfone';
import { brilho, cromaDe, OuvinteAtaques, OuvinteNotas, reconhecerAcorde, volume } from './ouvido';
import { tocarNota } from './som';
import { VirarBraco } from './virar-braco';
import { pressionado } from '@/lib/acessivel';

/* Exercícios de violão, guitarra e baixo: o microfone ouve o instrumento; o braço na tela é a alternativa. */

interface Props<T extends Exercicio['tipo']> {
  ex: Extract<Exercicio, { tipo: T }>;
  aoTerminar: (nota: number) => void;
  aoAparelho: (a: string) => void;
}

const Privacidade = () => <Text style={estilos.aviso}>{tr('O som do microfone é analisado aqui no aparelho e não é gravado nem enviado.')}</Text>;

// ---------- Afinar ----------

const SEGURAR_MS = 800;

export function ExercicioAfinar({ ex, aoTerminar, aoAparelho }: Props<'afinar'>) {
  const ajuste = ajusteDe(ex.afinacao);
  const cordas = [...ex.afinacao].map((nota, i) => ({ nota, corda: ex.afinacao.length - i }));
  const [atual, setAtual] = useState(0);
  const [prontas, setProntas] = useState<number[]>([]);
  const [cents, setCents] = useState<number | null>(null);
  const afinadaDesde = useRef<number | null>(null);
  const mudoAte = useRef(0);
  const acabou = useRef(false);

  const escuta = useEscuta(ajuste.tamanho, (buf, taxa, t) => {
    if (acabou.current || t < mudoAte.current) return;
    const f = alturaDe(buf, taxa, ajuste);
    const c = f === null ? null : centsDaNota(f, cordas[atual]!.nota);
    setCents(c);
    if (c === null || Math.abs(c) > ex.toleranciaCents) { afinadaDesde.current = null; return; }
    afinadaDesde.current ??= t;
    if (t - afinadaDesde.current < SEGURAR_MS) return;
    afinadaDesde.current = null;
    const feitas = [...new Set([...prontas, atual])];
    setProntas(feitas);
    const falta = cordas.findIndex((_, i) => !feitas.includes(i));
    if (falta < 0) { acabou.current = true; aoTerminar(100); } else setAtual(falta);
  });

  const terminou = prontas.length === cordas.length;
  const dica = terminou ? tr('Tudo afinado. Agora sim.')
    : !escuta.ligado ? tr('Ligue o microfone e toque a corda escolhida.')
      : cents === null ? tr('Toque a corda e deixe soar.')
        : Math.abs(cents) <= ex.toleranciaCents ? tr('Aí! Deixe soar mais um pouco.')
          : cents < 0 ? tr('Está baixa: aperte a tarraxa devagar.') : tr('Está alta: afrouxe um pouco.');

  return (
    <View style={{ gap: 12 }}>
      <View style={estilos.placar}>
        <Text style={estilos.grande}>{terminou ? '✓' : nomeNota(cordas[atual]!.nota)}</Text>
        <Text style={estilos.passo}>{terminou ? tr('cordas afinadas') : tr('{0}ª corda', cordas[atual]!.corda)}</Text>
      </View>
      <Medidor cents={terminou ? null : cents} tolerancia={ex.toleranciaCents} />
      <View style={estilos.cordas}>
        {cordas.map((c, i) => (
          <Pressable key={c.corda} accessibilityRole="button" {...pressionado(i === atual && !terminou)} accessibilityLabel={tr('{0}ª corda, {1}{2}', c.corda, nomeNota(c.nota), prontas.includes(i) ? tr(', afinada') : '')}
            onPress={() => { setAtual(i); afinadaDesde.current = null; }}
            style={[estilos.corda, i === atual && !terminou && { borderColor: cores.primaria, borderWidth: 4 }, prontas.includes(i) && { backgroundColor: cores.certo, borderColor: cores.certo }]}>
            <Text style={[estilos.textoCorda, prontas.includes(i) && { color: cores.sobreCerto }]}>{`${nomeNota(c.nota)}${prontas.includes(i) ? ' ✓' : ''}`}</Text>
          </Pressable>
        ))}
      </View>
      <View accessibilityLiveRegion="polite"><Texto suave>{dica}</Texto></View>
      {!!escuta.erro && <Text style={estilos.erro}>{escuta.erro}</Text>}
      {!escuta.ligado && !terminou && <Botao titulo={tr('Ligar o microfone')} onPress={async () => { if (await escuta.ligar()) aoAparelho('microfone'); }} />}
      {!terminou && (
        <>
          <Botao secundario titulo={tr('Ouvir a nota da corda')} onPress={() => { mudoAte.current = performance.now() + 1700; tocarNota(cordas[atual]!.nota, 1.5); }} />
          <Botao secundario titulo={tr('Já afinei com outro afinador (vale 70)')} onPress={() => { acabou.current = true; setProntas(cordas.map((_, i) => i)); aoAparelho('outro-afinador'); aoTerminar(70); }} />
        </>
      )}
      <Privacidade />
    </View>
  );
}

// ---------- Notas e acordes no braço ----------

/** Trecho para ouvir acordes: longo o bastante para separar as notas graves. */
const TRECHO_ACORDE = 16_384;
/** Espera depois do ataque para o trecho conter só o acorde novo. */
const ESPERA_ACORDE_MS = 380;
/** Só acusa outro acorde quando ele ganha com folga; na dúvida, pede para tocar de novo sem descontar. */
const CLAREZA_MINIMA = 0.05;

export function ExercicioBraco({ ex, aoTerminar, aoAparelho, aoErrar, nome = nomeNota, comProximo }: Props<'cordas' | 'cifras'> & { aoErrar?: (erros: boolean[]) => void; nome?: (nota: number) => string; comProximo?: boolean }) {
  const ajuste = ajusteDe(ex.afinacao);
  const instrumento = useInstrumentoDaTela(ex.afinacao);
  const [toques, setToques] = useState<Toque[]>([]);
  const [ouvi, setOuvi] = useState<string | null>(null);
  const estado = useMemo(() => avaliarSequencia(ex, toques, nome), [ex, toques, nome]);
  const avisou = useRef(false);
  const mudoAte = useRef(0);
  const notas = useRef(new OuvinteNotas((ajuste.tamanho / 44_100) * 1000));
  const ataques = useRef(new OuvinteAtaques());
  const analisarEm = useRef<number | null>(null);

  const registrar = (...novos: Toque[]) => { setOuvi(null); setToques((v) => [...v, ...novos]); };

  const soaram = useRef(new Map<number, number>());
  const batida = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(batida.current), []);
  const conferirBatida = useRef(() => {});
  conferirBatida.current = () => {
    const cordas = soaram.current;
    soaram.current = new Map();
    if (ex.tipo !== 'cifras' || estado.terminou) return;
    const r = conferirForma(ex.afinacao, ex.acordes[estado.passo]!.casas, cordas);
    const t = performance.now();
    if (!r.aviso) { registrar(...estado.alvo.map((nota) => ({ tipo: 'toque' as const, nota, t }))); return; }
    // A nota errada de uma corda pode ser certa em outra: aí só avisa.
    if (r.errada !== null && !estado.alvo.includes(r.errada)) registrar({ tipo: 'toque', nota: r.errada, t });
    setOuvi(r.aviso);
  };
  const midi = useMidi((e) => {
    if (e.tipo !== 'toque' || !e.corda || estado.terminou) return;
    if (ex.tipo === 'cordas') {
      const r = conferirCorda(ex.afinacao, ex.notas[estado.passo]!, e.corda, e.nota);
      if (r.aviso) setOuvi(r.aviso);
      else registrar({ tipo: 'toque', nota: e.nota, t: e.t });
      return;
    }
    if (soaram.current.size === 0) batida.current = setTimeout(() => conferirBatida.current(), JANELA_DA_BATIDA_MS);
    soaram.current.set(e.corda, e.nota);
  }, ['corda'], { semPedir: true });
  useEffect(() => { if (midi.captador) aoAparelho(`midi:${midi.captador}`); }, [midi.captador, aoAparelho]);

  const escuta = useEscuta(ex.tipo === 'cifras' ? TRECHO_ACORDE : ajuste.tamanho, (buf, taxa, t) => {
    if (estado.terminou || t < mudoAte.current || midi.captador) return;
    const fim = buf.subarray(buf.length - 1024);
    if (ex.tipo === 'cordas') {
      const nota = notas.current.quadro(t, alturaDe(buf, taxa, ajuste), volume(fim), brilho(fim));
      if (nota !== null) registrar({ tipo: 'toque', nota, t });
      return;
    }
    if (ataques.current.quadro(t, volume(fim), brilho(fim))) analisarEm.current = t + ESPERA_ACORDE_MS;
    if (analisarEm.current === null || t < analisarEm.current) return;
    analisarEm.current = null;
    const pedido = ex.acordes[estado.passo]!.nome;
    const r = reconhecerAcorde(cromaDe(buf, taxa), estado.alvo, pedido);
    if (r.certo) registrar(...estado.alvo.map((nota) => ({ tipo: 'toque' as const, nota, t })));
    else if (r.nome !== pedido && r.clareza >= CLAREZA_MINIMA) registrar({ tipo: 'toque', nota: -1, t, acordeOuvido: r.nome });
    else setOuvi(tr('Quase. Alguma corda não soou. Confira uma por uma e toque de novo.'));
  });

  useEffect(() => {
    if (estado.terminou && !avisou.current) { avisou.current = true; aoErrar?.(Array.from({ length: estado.total }, (_, i) => !!estado.tropecos[i])); aoTerminar(estado.nota); }
  }, [estado, aoTerminar, aoErrar]);

  const n = ex.afinacao.length;
  const posicoesDe = (casas: (number | null)[]): Posicao[] => casas.flatMap((casa, i) => (casa === null ? [] : [{ corda: n - i, casa }]));
  const todas = ex.tipo === 'cordas' ? ex.notas : ex.acordes.flatMap((a) => posicoesDe(a.casas));
  const acorde = ex.tipo === 'cifras' ? ex.acordes[estado.passo] : undefined;
  const alvo = estado.terminou ? [] : ex.tipo === 'cordas' ? [ex.notas[estado.passo]!] : posicoesDe(acorde!.casas);
  const legenda = ex.tipo === 'cordas' && !estado.terminou && ex.notas[estado.passo]!.legenda;
  const dedos = useMemo(() => (ex.tipo === 'cordas' ? dedosDaMao(ex.notas) : null), [ex]);
  const depois = comProximo && oQueVem(ex, estado.passo, nome);
  const abafadas = acorde?.casas.flatMap((c, i) => (c === null ? [n - i] : [])) ?? [];

  const ouvirComoSoa = () => {
    mudoAte.current = performance.now() + 1500;
    estado.alvo.forEach((nota) => tocarNota(nota, 1.2));
  };
  const naTela = (nota: number) => {
    aoAparelho('tela');
    tocarNota(nota, 0.4);
    mudoAte.current = performance.now() + 600;
    registrar({ tipo: 'toque', nota, t: performance.now(), tela: true });
  };

  return (
    <View style={{ gap: 12 }}>
      <View style={estilos.placar}>
        <Text style={estilos.grande}>{estado.terminou ? '✓' : acorde?.nome ?? nome(estado.alvo[0]!)}</Text>
        {legenda && <Text style={estilos.passo}>{legenda}</Text>}
        {dedos && !estado.terminou && <Text style={estilos.passo}>{`${ex.tipo === 'cordas' && ex.notas[estado.passo]!.casa > 0 ? tr('{0}ª casa, ', ex.notas[estado.passo]!.casa) : ''}${fraseDoDedo(dedos[estado.passo]!)}`}</Text>}
        <Text style={estilos.passo}>{tr('{0} de {1}', Math.min(estado.passo + (estado.terminou ? 0 : 1), estado.total), estado.total)}</Text>
        {depois && <Text style={estilos.passo}>{depois}</Text>}
      </View>
      <Instrumento3D instrumento={instrumento} afinacao={ex.afinacao} aoTocar={naTela} soou={toques.length || null}
        pose={acorde && !estado.terminou ? poseDoAcorde(acorde.casas) : poseDasNotas(alvo.map((n) => ({ ...n, dedo: dedos?.[estado.passo], texto: nome(notaDaCorda(ex.afinacao, n.corda, n.casa)) })), casaDoIndicador(ex.tipo === 'cordas' ? ex.notas : [], dedos), !!dedos)}>
        <Braco afinacao={ex.afinacao} casas={casasPara(todas)} alvo={alvo} abafadas={abafadas}
          acertadas={estado.acertadas} errada={estado.errada} aoTocar={naTela} nome={nome}
          dedoEm={acorde ? dedoEm(dedosDaForma(acorde.casas)) : () => dedos?.[estado.passo] ?? null} />
      </Instrumento3D>
      {!estado.terminou && (dedos || !!acorde && !!dedosDaForma(acorde.casas)?.length) && <Text style={estilos.aviso}>{O_QUE_E_O_NUMERO}</Text>}
      <VirarBraco />
      {!!escuta.erro && <Text style={estilos.erro}>{escuta.erro}</Text>}
      <View accessibilityLiveRegion="polite">{!estado.terminou && !!(ouvi ?? estado.retorno) && <Texto suave>{ouvi ?? estado.retorno}</Texto>}</View>
      {!estado.terminou && midi.captador && <Text style={estilos.aviso}>{tr('Ouvindo as cordas por: {0}', midi.captador)}</Text>}
      {!estado.terminou && !midi.captador && (escuta.ligado
        ? <Text style={estilos.aviso}>{ex.tipo === 'cifras' ? tr('Estou ouvindo. Toque o acorde e deixe soar.') : tr('Estou ouvindo. Uma nota por vez.')}</Text>
        : <Botao titulo={tr('Ouvir meu instrumento')} onPress={async () => { if (await escuta.ligar()) aoAparelho('microfone'); }} />)}
      {!estado.terminou && <Botao secundario titulo={tr('Escutar como soa')} onPress={ouvirComoSoa} />}
      {!escuta.ligado && !midi.captador && !estado.terminou && (
        <Text style={estilos.aviso}>{ex.tipo === 'cifras' ? tr('Sem instrumento? Toque as bolinhas do desenho, uma de cada vez.') : tr('Sem instrumento? Toque no desenho.')}</Text>
      )}
      {estado.terminou && <MapaDeErros grupos={mapaDaSequencia(ex, estado, nome)} />}
      {estado.terminou && <Botao secundario titulo={tr('Fazer de novo')} onPress={() => { avisou.current = false; setToques([]); }} />}
      {!midi.captador && <Privacidade />}
    </View>
  );
}

const estilos = StyleSheet.create({
  placar: { alignItems: 'center', paddingVertical: 8 },
  grande: { fontFamily: fontes.tituloForte, fontSize: 48, color: cores.primariaTexto },
  passo: { fontFamily: fontes.textoForte, color: cores.textoSuave },
  aviso: { fontFamily: fontes.textoMedio, color: cores.textoSuave, fontSize: 13, textAlign: 'center' },
  erro: { fontFamily: fontes.textoForte, color: cores.alerta },
  cordas: { flexDirection: 'row', gap: 8, justifyContent: 'center', flexWrap: 'wrap' },
  corda: { minWidth: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: cores.campoBorda, backgroundColor: cores.cartao, alignItems: 'center', justifyContent: 'center' },
  textoCorda: { fontFamily: fontes.textoForte, color: cores.texto },
});
