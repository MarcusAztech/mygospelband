import type { Exercicio } from '@mgb/contratos';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Botao } from '../campos';
import { Texto } from '../componentes';
import { cores, fontes } from '../tema';
import { avaliarSequencia, centsDaNota, nomeNota, type Toque } from './avaliacao';
import { Braco, casasPara, type Posicao } from './braco';
import { Medidor } from './medidor';
import { mapaDaSequencia } from './mapa';
import { MapaDeErros } from './mapa-de-erros';
import { detectarFrequencia, useEscuta } from './microfone';
import { brilho, cromaDe, OuvinteAtaques, OuvinteNotas, reconhecerAcorde, reduzir, volume } from './ouvido';
import { tocarNota } from './som';

/* Exercícios de violão, guitarra e baixo: o microfone ouve o instrumento; o braço na tela é a alternativa. */

interface Props<T extends Exercicio['tipo']> {
  ex: Extract<Exercicio, { tipo: T }>;
  aoTerminar: (nota: number) => void;
  aoAparelho: (a: string) => void;
}

/** Trecho e faixa de busca conforme a corda mais grave: o baixo precisa de uma janela maior. */
function ajusteDe(afinacao: number[]) {
  const grave = afinacao[0]! < 36;
  return grave ? { tamanho: 8192, fator: 4, minHz: 30, maxHz: 420 } : { tamanho: 4096, fator: 2, minHz: 65, maxHz: 1100 };
}
const alturaDe = (buf: Float32Array, taxa: number, a: ReturnType<typeof ajusteDe>) =>
  detectarFrequencia(reduzir(buf, a.fator), taxa / a.fator, a.minHz, a.maxHz);

const Privacidade = () => <Text style={estilos.aviso}>O som do microfone é analisado aqui no aparelho e não é gravado nem enviado.</Text>;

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
  const dica = terminou ? 'Tudo afinado. Agora sim.'
    : !escuta.ligado ? 'Ligue o microfone e toque a corda escolhida.'
      : cents === null ? 'Toque a corda e deixe soar.'
        : Math.abs(cents) <= ex.toleranciaCents ? 'Aí! Deixe soar mais um pouco.'
          : cents < 0 ? 'Está baixa: aperte a tarraxa devagar.' : 'Está alta: afrouxe um pouco.';

  return (
    <View style={{ gap: 12 }}>
      <View style={estilos.placar}>
        <Text style={estilos.grande}>{terminou ? '✓' : nomeNota(cordas[atual]!.nota)}</Text>
        <Text style={estilos.passo}>{terminou ? 'cordas afinadas' : `${cordas[atual]!.corda}ª corda`}</Text>
      </View>
      <Medidor cents={terminou ? null : cents} tolerancia={ex.toleranciaCents} />
      <View style={estilos.cordas}>
        {cordas.map((c, i) => (
          <Pressable key={c.corda} accessibilityRole="button" accessibilityState={{ selected: i === atual && !terminou }} accessibilityLabel={`${c.corda}ª corda, ${nomeNota(c.nota)}${prontas.includes(i) ? ', afinada' : ''}`}
            onPress={() => { setAtual(i); afinadaDesde.current = null; }}
            style={[estilos.corda, i === atual && !terminou && { borderColor: cores.primaria, borderWidth: 4 }, prontas.includes(i) && { backgroundColor: cores.certo, borderColor: cores.certo }]}>
            <Text style={[estilos.textoCorda, prontas.includes(i) && { color: cores.sobreCerto }]}>{`${nomeNota(c.nota)}${prontas.includes(i) ? ' ✓' : ''}`}</Text>
          </Pressable>
        ))}
      </View>
      <View accessibilityLiveRegion="polite"><Texto suave>{dica}</Texto></View>
      {!!escuta.erro && <Text style={estilos.erro}>{escuta.erro}</Text>}
      {!escuta.ligado && !terminou && <Botao titulo="Ligar o microfone" onPress={async () => { if (await escuta.ligar()) aoAparelho('microfone'); }} />}
      {!terminou && (
        <>
          <Botao secundario titulo="Ouvir a nota da corda" onPress={() => { mudoAte.current = performance.now() + 1700; tocarNota(cordas[atual]!.nota, 1.5); }} />
          <Botao secundario titulo="Já afinei com outro afinador (vale 70)" onPress={() => { acabou.current = true; setProntas(cordas.map((_, i) => i)); aoAparelho('outro-afinador'); aoTerminar(70); }} />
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

export function ExercicioBraco({ ex, aoTerminar, aoAparelho }: Props<'cordas' | 'cifras'>) {
  const ajuste = ajusteDe(ex.afinacao);
  const [toques, setToques] = useState<Toque[]>([]);
  const [ouvi, setOuvi] = useState<string | null>(null);
  const estado = useMemo(() => avaliarSequencia(ex, toques), [ex, toques]);
  const avisou = useRef(false);
  const mudoAte = useRef(0);
  const notas = useRef(new OuvinteNotas((ajuste.tamanho / 44_100) * 1000));
  const ataques = useRef(new OuvinteAtaques());
  const analisarEm = useRef<number | null>(null);

  const registrar = (...novos: Toque[]) => { setOuvi(null); setToques((v) => [...v, ...novos]); };

  const escuta = useEscuta(ex.tipo === 'cifras' ? TRECHO_ACORDE : ajuste.tamanho, (buf, taxa, t) => {
    if (estado.terminou || t < mudoAte.current) return;
    const fim = buf.subarray(buf.length - 1024);
    if (ex.tipo === 'cordas') {
      const nota = notas.current.quadro(t, alturaDe(buf, taxa, ajuste), volume(fim), brilho(fim));
      if (nota !== null) registrar({ tipo: 'toque', nota, t });
      return;
    }
    if (ataques.current.quadro(t, volume(fim), brilho(fim))) analisarEm.current = t + ESPERA_ACORDE_MS;
    if (analisarEm.current === null || t < analisarEm.current) return;
    analisarEm.current = null;
    const r = reconhecerAcorde(cromaDe(buf, taxa), estado.alvo);
    const pedido = ex.acordes[estado.passo]!.nome;
    if (r.certo) registrar(...estado.alvo.map((nota) => ({ tipo: 'toque' as const, nota, t })));
    else if (r.nome !== pedido && r.clareza >= CLAREZA_MINIMA) registrar({ tipo: 'toque', nota: -1, t, acordeOuvido: r.nome });
    else setOuvi('Quase. Alguma corda não soou. Confira uma por uma e toque de novo.');
  });

  useEffect(() => {
    if (estado.terminou && !avisou.current) { avisou.current = true; aoTerminar(estado.nota); }
  }, [estado.terminou, estado.nota, aoTerminar]);

  const n = ex.afinacao.length;
  const posicoesDe = (casas: (number | null)[]): Posicao[] => casas.flatMap((casa, i) => (casa === null ? [] : [{ corda: n - i, casa }]));
  const todas = ex.tipo === 'cordas' ? ex.notas : ex.acordes.flatMap((a) => posicoesDe(a.casas));
  const acorde = ex.tipo === 'cifras' ? ex.acordes[estado.passo] : undefined;
  const alvo = estado.terminou ? [] : ex.tipo === 'cordas' ? [ex.notas[estado.passo]!] : posicoesDe(acorde!.casas);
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
        <Text style={estilos.grande}>{estado.terminou ? '✓' : acorde?.nome ?? nomeNota(estado.alvo[0]!)}</Text>
        <Text style={estilos.passo}>{`${Math.min(estado.passo + (estado.terminou ? 0 : 1), estado.total)} de ${estado.total}`}</Text>
      </View>
      <Braco afinacao={ex.afinacao} casas={casasPara(todas)} alvo={alvo} abafadas={abafadas}
        acertadas={estado.acertadas} errada={estado.errada} aoTocar={naTela} />
      {!!escuta.erro && <Text style={estilos.erro}>{escuta.erro}</Text>}
      <View accessibilityLiveRegion="polite">{!estado.terminou && !!(ouvi ?? estado.retorno) && <Texto suave>{ouvi ?? estado.retorno}</Texto>}</View>
      {!estado.terminou && (escuta.ligado
        ? <Text style={estilos.aviso}>{ex.tipo === 'cifras' ? 'Estou ouvindo. Toque o acorde e deixe soar.' : 'Estou ouvindo. Uma nota por vez.'}</Text>
        : <Botao titulo="Ouvir meu instrumento" onPress={async () => { if (await escuta.ligar()) aoAparelho('microfone'); }} />)}
      {!estado.terminou && <Botao secundario titulo="Escutar como soa" onPress={ouvirComoSoa} />}
      {!escuta.ligado && !estado.terminou && (
        <Text style={estilos.aviso}>{ex.tipo === 'cifras' ? 'Sem instrumento? Toque as bolinhas do desenho, uma de cada vez.' : 'Sem instrumento? Toque no desenho.'}</Text>
      )}
      {estado.terminou && <MapaDeErros grupos={mapaDaSequencia(ex, estado)} />}
      {estado.terminou && <Botao secundario titulo="Fazer de novo" onPress={() => { avisou.current = false; setToques([]); }} />}
      <Privacidade />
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
