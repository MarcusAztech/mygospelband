import { tr } from '@/lib/idioma';
import type { TrechoDeCifra } from '@mgb/contratos';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { Aviso } from '../musicas/campos-musica';
import { espaco } from '../tema';
import { AcordeAndando } from './acorde-andando';
import { EscolherAcorde, LugaresDaCifra } from './quadro-de-acordes';
import { tocarAcordes } from './som';
import { conferirCifra, escrever, PASSO, preencher, sonsDaCifra, type Escritos } from './tirar-cifra';

/** Ouvir, escrever acorde por acorde e só então conferir. Ouvir de novo e trocar de ideia não tiram ponto. */
export function CartaoCifra({ t, etapa, total, aoConferir, aoAvancar }: {
  t: TrechoDeCifra; etapa: number; total: number; aoConferir: (certos: boolean[]) => void; aoAvancar: () => void;
}) {
  const [{ escritos, lugar }, setFolha] = useState<{ escritos: Escritos; lugar: number }>({ escritos: t.certos.map(() => null), lugar: 0 });
  const [ouviu, setOuviu] = useState(false);
  const [semSom, setSemSom] = useState(false);
  const [soando, setSoando] = useState<number | null>(null);
  const [conferido, setConferido] = useState<ReturnType<typeof conferirCifra> | null>(null);
  /** O último que soou, para ver no instrumento. */
  const [visto, setVisto] = useState(t.certos[0]!);
  const parar = useRef<(() => void) | null>(null);
  const relogios = useRef<ReturnType<typeof setTimeout>[]>([]);
  const silencio = () => { parar.current?.(); parar.current = null; relogios.current.forEach(clearTimeout); relogios.current = []; setSoando(null); };
  useEffect(() => () => { parar.current?.(); relogios.current.forEach(clearTimeout); }, []);

  /** Toca e acende o lugar que está soando. `de` é o primeiro lugar da lista. */
  const tocar = (quais: Escritos, de = 0) => {
    silencio();
    const sons = sonsDaCifra(t, quais);
    parar.current = tocarAcordes(sons);
    if (!parar.current) { setSemSom(true); return false; }
    const fim = sons.at(-1)!;
    relogios.current = [
      ...sons.map((s) => setTimeout(() => { const i = Math.round(s.em / PASSO); setSoando(de + i); setVisto(quais[i]!); }, s.em * 1000)),
      setTimeout(() => setSoando(null), (fim.em + fim.dura) * 1000),
    ];
    return true;
  };
  const ouvirTudo = () => { if (tocar(t.certos)) setOuviu(true); };
  const escolher = (opcao: number) => {
    silencio();
    parar.current = tocarAcordes([{ notas: t.opcoes[opcao]!.notas, em: 0, dura: PASSO }]);
    setFolha(preencher(escritos, lugar, opcao));
  };
  const conferir = () => { silencio(); const r = conferirCifra(t, escritos); setConferido(r); aoConferir(r.certos); };
  const cheia = escritos.every((e) => e !== null);
  const acertouTudo = conferido?.certos.every(Boolean);

  return (
    <Cartao titulo={tr('Trecho {0} de {1}', etapa + 1, total)}>
      <Texto forte>{tr('Que acordes estão tocando?')}</Texto>
      <Texto suave>{t.contexto}</Texto>
      <Botao variante="ambar" titulo={ouviu ? tr('Ouvir de novo') : tr('Ouvir o trecho')} onPress={ouvirTudo} />
      {semSom && <Aviso>{tr('Este aparelho não toca o som aqui. Abra o app no navegador para treinar o ouvido.')}</Aviso>}
      <LugaresDaCifra opcoes={t.opcoes} certos={t.certos} escritos={escritos} lugar={!conferido && ouviu ? lugar : null} soando={soando} conferidos={conferido?.certos}
        porLinha={t.certos.length > 4 ? 3 : 4} desabilitado={!ouviu}
        aoTocar={{ faz: tr('Ouvir só este.'), tocar: (i) => { tocar([t.certos[i]!], i); if (!conferido) setFolha({ escritos, lugar: i }); } }} />
      {!conferido && (
        <>
          <Texto suave>{ouviu ? tr('Toque num quadrado para ouvir só aquele acorde. Depois escolha embaixo o nome dele. Ouvir de novo e trocar não tiram ponto.') : tr('Ouça antes de responder. Pode repetir quantas vezes quiser.')}</Texto>
          <EscolherAcorde opcoes={t.opcoes} desabilitado={!ouviu} aoEscolher={escolher} />
          <Botao titulo={cheia ? tr('Conferir') : tr('Escreva todos os acordes')} desabilitado={!cheia} onPress={conferir} />
        </>
      )}
      {conferido && (
        <View style={{ gap: espaco.p }} accessibilityLiveRegion="polite">
          <Texto forte>{acertouTudo ? tr('Isso! A cifra está certinha.') : tr('A cifra é {0}', escrever(t, 'nome'))}</Texto>
          {conferido.dica && <Texto>{conferido.dica}</Texto>}
          <Texto suave>{tr('Em graus: {0}. Este caminho serve em qualquer tom.', escrever(t, 'grau'))}</Texto>
          <Botao secundario titulo={tr('Ouvir a cifra certa')} onPress={() => tocar(t.certos)} />
          {!acertouTudo && <Botao secundario titulo={tr('Ouvir como você escreveu')} onPress={() => tocar(escritos)} />}
          <Botao titulo={etapa + 1 < total ? tr('Próximo trecho') : tr('Ver resultado')} onPress={() => { silencio(); aoAvancar(); }} />
          <Texto forte>{t.opcoes[visto]!.nome}</Texto>
          <AcordeAndando acorde={t.opcoes[visto]!.nome} tocando={soando !== null} />
        </View>
      )}
    </Cartao>
  );
}
