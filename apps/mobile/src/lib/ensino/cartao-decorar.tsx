import { tr } from '@/lib/idioma';
import type { TrechoParaDecorar } from '@mgb/contratos';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { espaco } from '../tema';
import { AcordeAndando } from './acorde-andando';
import { comecarFolha, conferirDecorado, type Decorado, nomeDoTrecho } from './decorar';
import { EscolherAcorde, LugaresDaCifra } from './quadro-de-acordes';
import { tocarAcordes } from './som';
import { PASSO, preencher, sonsDaCifra, type Escritos } from './tirar-cifra';

/** Olhar, esconder, escrever de memória e só então conferir. Sem `olharAntes`, já começa escondido. */
export function CartaoDecorar({ t, etapa, total, olharAntes, aoConferir, aoAvancar }: {
  t: TrechoParaDecorar; etapa: number; total: number; olharAntes: boolean; aoConferir: (d: Decorado) => void; aoAvancar: () => void;
}) {
  const [olhando, setOlhando] = useState(olharAntes);
  const [espiou, setEspiou] = useState(false);
  const [{ escritos, lugar }, setFolha] = useState(() => comecarFolha(t));
  const [conferido, setConferido] = useState<ReturnType<typeof conferirDecorado> | null>(null);
  const [soando, setSoando] = useState<number | null>(null);
  /** O último que soou, para ver no instrumento. */
  const [visto, setVisto] = useState(t.certos[0]!);
  const parar = useRef<(() => void) | null>(null);
  const relogios = useRef<ReturnType<typeof setTimeout>[]>([]);
  const silencio = () => { parar.current?.(); parar.current = null; relogios.current.forEach(clearTimeout); relogios.current = []; setSoando(null); };
  useEffect(() => () => { parar.current?.(); relogios.current.forEach(clearTimeout); }, []);

  /** Toca e acende o lugar que soa. Sem som no aparelho, o treino segue: ele é de memória, não de ouvido. */
  const tocar = (quais: Escritos, de = 0) => {
    silencio();
    const sons = sonsDaCifra(t, quais);
    parar.current = tocarAcordes(sons);
    const fim = sons.at(-1);
    if (!parar.current || !fim) return;
    relogios.current = [
      ...sons.map((s) => setTimeout(() => { const i = Math.round(s.em / PASSO); setSoando(de + i); setVisto(quais[i]!); }, s.em * 1000)),
      setTimeout(() => setSoando(null), (fim.em + fim.dura) * 1000),
    ];
  };
  const esconder = () => { silencio(); setFolha(comecarFolha(t)); setOlhando(false); };
  const olhar = () => { silencio(); setEspiou(!olharAntes); setOlhando(true); };
  const escolher = (opcao: number) => {
    tocar([opcao], lugar);
    setFolha(preencher(escritos, lugar, opcao));
  };
  const conferir = () => { silencio(); const r = conferirDecorado(t, escritos, espiou); setConferido(r); aoConferir(r); };
  const cheia = escritos.every((e) => e !== null);
  const acertouTudo = conferido?.certos.every(Boolean);

  return (
    <Cartao titulo={nomeDoTrecho(t, etapa, total)}>
      {t.vezes > 1 && <Texto suave>{tr('Esta sequência toca {0} vezes seguidas.', t.vezes)}</Texto>}
      <Texto forte>{olhando ? tr('Olhe com calma e procure o que se repete.') : conferido ? tr('Veja como ficou:') : tr('Quais são os acordes, na ordem?')}</Texto>
      <LugaresDaCifra opcoes={t.opcoes} certos={t.certos} escritos={olhando ? t.certos : escritos} lugar={olhando || conferido ? null : lugar} soando={soando}
        conferidos={conferido?.certos} porLinha={t.certos.length === 5 || t.certos.length === 6 ? 3 : 4}
        aoTocar={olhando || conferido
          ? { faz: tr('Ouvir.'), tocar: (i) => tocar([t.certos[i]!], i) }
          : { faz: tr('Escrever aqui.'), tocar: (i) => { if (!t.dados.includes(i)) setFolha({ escritos, lugar: i }); } }} />
      {olhando && (
        <>
          <Botao variante="ambar" titulo={tr('Ouvir a sequência')} onPress={() => tocar(t.certos)} />
          <Botao titulo={tr('Esconder e escrever')} onPress={esconder} />
          <Texto forte>{t.opcoes[visto]!.nome}</Texto>
          <AcordeAndando acorde={t.opcoes[visto]!.nome} tocando={soando !== null} />
        </>
      )}
      {!olhando && !conferido && (
        <>
          <EscolherAcorde opcoes={t.opcoes} aoEscolher={escolher} />
          <Botao titulo={cheia ? tr('Conferir') : tr('Escreva todos os acordes')} desabilitado={!cheia} onPress={conferir} />
          <Botao secundario titulo={olharAntes ? tr('Olhar de novo') : tr('Olhar antes (vale metade)')} onPress={olhar} />
        </>
      )}
      {conferido && (
        <View style={{ gap: espaco.p }} accessibilityLiveRegion="polite">
          <Texto forte>{acertouTudo ? tr('Isso! Estava tudo na cabeça.') : tr('São {0}', t.certos.map((c) => t.opcoes[c]!.nome).join('  '))}</Texto>
          <Botao secundario titulo={tr('Ouvir a sequência certa')} onPress={() => tocar(t.certos)} />
          <Botao titulo={etapa + 1 < total ? tr('Próxima parte') : tr('Ver resultado')} onPress={() => { silencio(); aoAvancar(); }} />
          <Texto forte>{t.opcoes[visto]!.nome}</Texto>
          <AcordeAndando acorde={t.opcoes[visto]!.nome} tocando={soando !== null} />
        </View>
      )}
    </Cartao>
  );
}
