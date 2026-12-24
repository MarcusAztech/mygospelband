import { tr } from '@/lib/idioma';
import type { TrocaParaLigar } from '@mgb/contratos';
import { type RefObject, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { cores, espaco, fontes, raio } from '../tema';
import { ajusteDe, alturaDe } from './altura';
import { nomeNota } from './avaliacao';
import { Braco } from './braco';
import { Instrumento3D } from './em-3d/instrumento-3d';
import { casaDoIndicador, poseDasNotas } from './em-3d/pose';
import { useInstrumentoDaTela } from './em-3d/qual-instrumento';
import type { AoQuadro } from './entrada-microfone';
import { COMECO_DA_LIGACAO, explicarLigacao, notaDaLigacao, outrasLigacoes, tocarLigacao } from './ligar-acordes';
import { useMidi } from './midi';
import { brilho, OuvinteNotas, volume } from './ouvido';
import { tocarNota, tocarSons } from './som';
import { VirarBraco } from './virar-braco';

const CASAS = [0, 1, 2, 3, 4, 5, 6];

/** Uma troca: a nota de saída, uma que leve à seguinte e a chegada. O microfone fica com a tela e chega por `quadro`. */
export function CartaoLigacao({ troca, afinacao, titulo, ultima, ouvindo, quadro, aoAvancar }: {
  troca: TrocaParaLigar; afinacao: number[]; titulo: string; ultima: boolean; ouvindo: boolean;
  quadro: RefObject<AoQuadro | null>; aoAvancar: (nota: number) => void;
}) {
  const { de, para, ligacoes } = troca;
  const [estado, setEstado] = useState(COMECO_DA_LIGACAO);
  const [viu, setViu] = useState(false);
  const mudoAte = useRef(0);
  const parar = useRef<(() => void) | null>(null);
  const ouvinte = useRef<OuvinteNotas | null>(null);
  useEffect(() => () => parar.current?.(), []);
  const responder = (nota: number) => setEstado((e) => tocarLigacao(e, nota, troca));
  const instrumento = useInstrumentoDaTela(afinacao);
  const [soou, setSoou] = useState(0);
  const { captador } = useMidi((e) => { if (e.tipo === 'toque' && e.corda) responder(e.nota); }, ['corda'], { semPedir: true });

  useEffect(() => {
    if (!ouvindo || captador) return;
    const ajuste = ajusteDe(afinacao);
    ouvinte.current = new OuvinteNotas((ajuste.tamanho / 44_100) * 1000);
    const ouvir: AoQuadro = (buf, taxa, t) => {
      // O microfone não pode ouvir o que o próprio app toca.
      if (t < mudoAte.current) return;
      const fim = buf.subarray(buf.length - 1024);
      const nota = ouvinte.current!.quadro(t, alturaDe(buf, taxa, ajuste), volume(fim), brilho(fim));
      if (nota !== null) setEstado((e) => tocarLigacao(e, nota, troca));
    };
    quadro.current = ouvir;
    return () => { if (quadro.current === ouvir) quadro.current = null; };
  }, [ouvindo, captador, afinacao, troca, quadro]);

  const naTela = (nota: number) => { tocarNota(nota, 0.6); setSoou((n) => n + 1); mudoAte.current = performance.now() + 800; responder(nota); };
  const ouvirNotas = (notas: number[]) => {
    parar.current?.();
    parar.current = tocarSons(notas.map((nota, i) => ({ nota, em: i * 0.6, dura: 0.6 })));
    mudoAte.current = performance.now() + notas.length * 600 + 300;
  };
  const nomes = new Map([...ligacoes, de, para].map((n) => [n.nota % 12, n.nome]));
  const nome = (n: number) => nomes.get(n % 12) ?? nomeNota(n);
  // Cada nota de ligação perto da chegada, na corda em que cabe sem sair das casas mostradas.
  const lugarDe = (nota: number) => afinacao.map((solta, i) => ({ corda: afinacao.length - i, casa: nota - solta })).filter((p) => p.casa >= 0 && p.casa <= 6).at(-1);
  const lugares = (quais: typeof ligacoes) => quais.flatMap((l) => lugarDe(l.nota) ?? lugarDe(l.nota + 12) ?? []);
  const { passo, escolhida } = estado;
  const terminou = passo === 3;
  const alvo = terminou ? [] : passo === 0 ? [de] : passo === 1 ? (viu ? lugares(ligacoes) : []) : [para];
  return (
    <Cartao titulo={titulo}>
      <View style={estilos.linha} accessible accessibilityLabel={tr('De {0} para {1}', de.acorde, para.acorde)}>
        <Text style={estilos.acorde}>{de.acorde}</Text>
        <Text style={estilos.seta}>→</Text>
        <Text style={estilos.acorde}>{para.acorde}</Text>
      </View>
      <View style={estilos.linha} role="img" accessibilityLabel={tr('{0} de 3 notas', passo)}>
        {[de.nome, escolhida?.nome ?? '?', para.nome].map((n, i) => (
          <View key={i} style={[estilos.nota, i === passo && estilos.vez, i < passo && estilos.feita]}>
            <Text style={estilos.nome}>{n}</Text>
            {i < passo && <Text style={estilos.certo}>✓</Text>}
          </View>
        ))}
      </View>
      <View accessibilityLiveRegion="polite" style={{ gap: espaco.p }}>
        {!terminou && <Texto forte>{estado.aviso ?? [tr('Toque {0}.', de.nome), tr('Agora uma nota que leve até {0}.', para.nome), tr('Boa. Chegue em {0}.', para.nome)][passo]}</Texto>}
        {terminou && escolhida && <Texto forte>{explicarLigacao(escolhida, troca)}</Texto>}
        {terminou && escolhida && <Texto suave>{outrasLigacoes(troca, escolhida)}</Texto>}
      </View>
      <Instrumento3D instrumento={instrumento} afinacao={afinacao} aoTocar={naTela} soou={soou || null}
        pose={poseDasNotas(alvo.map(({ corda, casa }) => ({ corda, casa, texto: nome(afinacao[afinacao.length - corda]! + casa) })), casaDoIndicador([de, para], null), false)}>
        <Braco afinacao={afinacao} casas={CASAS} alvo={alvo} acertadas={[]} errada={null} aoTocar={naTela} nome={nome} />
      </Instrumento3D>
      <VirarBraco />
      {!terminou && <Texto suave>{captador ? tr('Ouvindo as cordas por: {0}', captador) : ouvindo ? tr('Estou ouvindo. Uma nota por vez, em qualquer lugar do braço.') : tr('Sem instrumento? Toque no desenho.')}</Texto>}
      {!terminou && <Botao secundario titulo={tr('Ouvir {0} e {1}', de.nome, para.nome)} onPress={() => ouvirNotas([de.nota, para.nota])} />}
      {passo === 1 && estado.erros > 0 && !viu && <Botao secundario titulo={tr('Mostrar as notas')} onPress={() => setViu(true)} />}
      {terminou && escolhida && <Botao secundario titulo={tr('Ouvir como ficou')} onPress={() => ouvirNotas([de.nota, escolhida.nota, para.nota])} />}
      {terminou && <Botao titulo={ultima ? tr('Ver resultado') : tr('Próxima troca')} onPress={() => aoAvancar(notaDaLigacao(estado.erros, viu))} />}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: espaco.m },
  acorde: { fontFamily: fontes.tituloForte, fontSize: 36, color: cores.primariaTexto },
  seta: { fontFamily: fontes.textoForte, fontSize: 24, color: cores.textoSuave },
  nota: { minWidth: 64, minHeight: 56, paddingHorizontal: espaco.p, alignItems: 'center', justifyContent: 'center', borderRadius: raio.campo, borderWidth: 2, borderColor: cores.campoBorda, backgroundColor: cores.cartao },
  vez: { borderColor: cores.primaria },
  feita: { borderColor: cores.certo },
  nome: { fontFamily: fontes.textoForte, fontSize: 16, color: cores.texto },
  certo: { fontFamily: fontes.textoForte, fontSize: 14, color: cores.certo },
});
