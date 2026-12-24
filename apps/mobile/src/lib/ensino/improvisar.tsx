import { tr } from '@/lib/idioma';
import { type ReactNode, useMemo, useState } from 'react';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { Aviso } from '../musicas/campos-musica';
import { Pilulas } from '../pilulas';
import { AcordesNaVez, EscolherCompasso, EscolherJeito, EscolherParte, fraseDaContagem, useAcompanhamento } from './acompanhamento';
import { ControleBpm } from './controle-bpm';
import { caminhosDoTom, classesParaDescansar, type CompassoDaBanda, type JeitoDaBanda, notasParaDescansar, type ParteDaBanda } from './improviso';
import { audio } from './som';

/** Embaixo do desenho da escala: uma banda simples repete quatro acordes do tom e a pessoa inventa por cima. */
export function Improvisar({ tom, classes, desenho }: { tom: string; classes: number[]; /** A escala no instrumento, com estas notas acesas. */ desenho: (descanso: number[]) => ReactNode }) {
  const caminhos = useMemo(() => caminhosDoTom(tom), [tom]);
  const [qual, setQual] = useState(0);
  const [bpm, setBpm] = useState(75);
  const [tipo, setTipo] = useState<CompassoDaBanda>('4/4');
  const [fora, setFora] = useState<ParteDaBanda | null>(null);
  const [jeito, setJeito] = useState<JeitoDaBanda>('comum');
  const [tocando, setTocando] = useState(false);
  const [semSom, setSemSom] = useState(false);
  const acordes = caminhos[qual]!;
  const compasso = useAcompanhamento(acordes, bpm, tocando, tipo, fora, 0, jeito)?.compasso ?? null;
  const daVez = compasso === null ? null : acordes[Math.max(compasso, 0)]!;
  const alternar = () => {
    const pode = tocando || !!audio();
    setSemSom(!pode);
    if (pode) setTocando(!tocando);
  };
  return (
    <Cartao titulo={tr('Improvisar com a banda')}>
      <Texto>{tr('A banda repete quatro acordes e você inventa por cima com as notas do desenho. Aqui não tem nota nem erro.')}</Texto>
      <Pilulas valor={String(qual)} aoEscolher={(v) => setQual(Number(v))} opcoes={caminhos.map((c, i) => ({ valor: String(i), rotulo: c.join(' · ') }))} />
      <ControleBpm bpm={bpm} aoMudar={setBpm} />
      <EscolherCompasso valor={tipo} aoEscolher={setTipo} />
      <EscolherJeito valor={jeito} compasso={tipo} aoEscolher={setJeito} />
      <EscolherParte fora={fora} aoEscolher={setFora} />
      {daVez && (
        <>
          <AcordesNaVez acordes={acordes} daVez={compasso} />
          <Texto forte>{compasso === -1 ? fraseDaContagem(tipo) : tr('Agora é {0}. Descanse em {1}.', daVez, notasParaDescansar(daVez, classes))}</Texto>
          {desenho(classesParaDescansar(daVez, classes))}
          <Texto suave>{tr('As notas acesas são as de descansar. As outras da escala servem de caminho.')}</Texto>
        </>
      )}
      <Botao variante="ambar" titulo={tocando ? tr('Parar a banda') : tr('Tocar a banda')} onPress={alternar} />
      {semSom && <Aviso>{tr('Este aparelho não conseguiu tocar o som.')}</Aviso>}
      <Texto suave>{tr('Comece com três notas só e deixe silêncio entre uma frase e outra.')}</Texto>
    </Cartao>
  );
}
