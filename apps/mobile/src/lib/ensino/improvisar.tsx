import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { Aviso } from '../musicas/campos-musica';
import { Pilulas } from '../pilulas';
import { cores, espaco, fontes } from '../tema';
import { ControleBpm } from './controle-bpm';
import { caminhosDoTom, notasParaDescansar, sonsDoCompasso, TEMPOS } from './improviso';
import { audio, clique, tocarNota, tocarPeca } from './som';

/** Folga para marcar o próximo compasso: com a tela ocupada, o som não pode atrasar. */
const FOLGA = 0.4;

/** Repete os acordes até parar, depois de um compasso de contagem. Devolve o compasso que soa (-1 na contagem) ou nulo parado. */
function useAcompanhamento(acordes: string[], bpm: number, tocando: boolean): number | null {
  const [compasso, setCompasso] = useState<number | null>(null);
  useEffect(() => {
    const ctx = tocando ? audio() : null;
    if (!ctx) return;
    const dura = (TEMPOS * 60) / bpm;
    const contagem = ctx.currentTime + 0.1;
    const inicio = contagem + dura;
    for (let t = 0; t < TEMPOS; t++) clique(contagem + (t * dura) / TEMPOS, t === 0);
    let n = 0;
    let soando: { ate: number; parar: () => void }[] = [];
    const marcar = () => {
      // Aba parada em segundo plano: pula os compassos que já passaram em vez de tocar todos juntos.
      n = Math.max(n, Math.ceil((ctx.currentTime - inicio) / dura));
      while (inicio + n * dura < ctx.currentTime + FOLGA) {
        const comeca = inicio + n * dura;
        for (const s of sonsDoCompasso(acordes[n % acordes.length]!, bpm)) {
          const parar = 'peca' in s ? tocarPeca(s.peca, comeca + s.em, s.volume) : tocarNota(s.nota, s.dura, comeca + s.em, s.volume);
          soando.push({ ate: comeca + dura + 1, parar });
        }
        n += 1;
      }
      soando = soando.filter((s) => s.ate > ctx.currentTime);
      const agora = Math.floor((ctx.currentTime - inicio) / dura);
      setCompasso(agora < 0 ? -1 : agora % acordes.length);
    };
    marcar();
    const relogio = setInterval(marcar, 50);
    return () => { clearInterval(relogio); soando.forEach((s) => s.parar()); setCompasso(null); };
  }, [acordes, bpm, tocando]);
  return compasso;
}

/** Embaixo do desenho da escala: uma banda simples repete quatro acordes do tom e a pessoa inventa por cima. */
export function Improvisar({ tom, classes }: { tom: string; classes: number[] }) {
  const caminhos = useMemo(() => caminhosDoTom(tom), [tom]);
  const [qual, setQual] = useState(0);
  const [bpm, setBpm] = useState(75);
  const [tocando, setTocando] = useState(false);
  const [semSom, setSemSom] = useState(false);
  const acordes = caminhos[qual]!;
  const compasso = useAcompanhamento(acordes, bpm, tocando);
  const daVez = compasso === null ? null : acordes[Math.max(compasso, 0)]!;
  const alternar = () => {
    const pode = tocando || !!audio();
    setSemSom(!pode);
    if (pode) setTocando(!tocando);
  };
  return (
    <Cartao titulo="Improvisar com a banda">
      <Texto>A banda repete quatro acordes e você inventa por cima com as notas do desenho. Aqui não tem nota nem erro.</Texto>
      <Pilulas valor={String(qual)} aoEscolher={(v) => setQual(Number(v))} opcoes={caminhos.map((c, i) => ({ valor: String(i), rotulo: c.join(' · ') }))} />
      <ControleBpm bpm={bpm} aoMudar={setBpm} />
      {daVez && (
        <>
          <View style={estilos.fila}>
            {acordes.map((a, i) => (
              <View key={i} style={[estilos.acorde, i === compasso && estilos.aceso]}>
                <Text style={[estilos.nome, i === compasso && { color: cores.sobrePrimaria }]}>{a}</Text>
              </View>
            ))}
          </View>
          <Texto forte>{compasso === -1 ? 'Conte quatro e entre.' : `Agora é ${daVez}. Descanse em ${notasParaDescansar(daVez, classes)}.`}</Texto>
        </>
      )}
      <Botao variante="ambar" titulo={tocando ? 'Parar a banda' : 'Tocar a banda'} onPress={alternar} />
      {semSom && <Aviso>Este aparelho não conseguiu tocar o som.</Aviso>}
      <Texto suave>Comece com três notas só e deixe silêncio entre uma frase e outra.</Texto>
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', gap: espaco.p },
  acorde: { flex: 1, minHeight: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.primariaClara },
  aceso: { backgroundColor: cores.primaria },
  nome: { fontFamily: fontes.textoForte, fontSize: 16, color: cores.primariaTexto },
});
