import type { TrechoDeCifra } from '@mgb/contratos';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { Aviso } from '../musicas/campos-musica';
import { cores, espaco, fontes, raio } from '../tema';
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
      ...sons.map((s) => setTimeout(() => setSoando(de + Math.round(s.em / PASSO)), s.em * 1000)),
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
    <Cartao titulo={`Trecho ${etapa + 1} de ${total}`}>
      <Texto forte>Que acordes estão tocando?</Texto>
      <Texto suave>{t.contexto}</Texto>
      <Botao variante="ambar" titulo={ouviu ? 'Ouvir de novo' : 'Ouvir o trecho'} onPress={ouvirTudo} />
      {semSom && <Aviso>Este aparelho não toca o som aqui. Abra o app no navegador para treinar o ouvido.</Aviso>}
      <View style={estilos.linha}>
        {t.certos.map((certa, i) => {
          const dito = escritos[i] ?? null;
          const nome = dito === null ? null : t.opcoes[dito]!.nome;
          const certo = conferido?.certos[i];
          return (
            <Pressable key={i} accessibilityRole="button" disabled={!ouviu} aria-disabled={!ouviu} aria-current={!conferido && ouviu && lugar === i ? 'step' : undefined}
              accessibilityLabel={`${i + 1}º acorde: ${nome ?? 'vazio'}${certo === undefined ? '' : certo ? ', certo' : `, era ${t.opcoes[certa]!.nome}`}. Ouvir só este.`}
              onPress={() => { tocar([certa], i); if (!conferido) setFolha({ escritos, lugar: i }); }}
              style={[estilos.lugar, { flexBasis: t.certos.length > 4 ? '30%' : '21%' }, !ouviu && { opacity: 0.5 }, !conferido && ouviu && lugar === i && estilos.daVez, soando === i && estilos.soando,
                certo === true && { borderColor: cores.certo }, certo === false && { borderColor: cores.alerta }]}>
              <Text style={estilos.nome}>{nome ?? '?'}</Text>
              {certo === true && <Text style={[estilos.marca, { color: cores.certo }]}>✓</Text>}
              {certo === false && <Text style={[estilos.marca, { color: cores.alerta }]}>{`✕ ${t.opcoes[certa]!.nome}`}</Text>}
            </Pressable>
          );
        })}
      </View>
      {!conferido && (
        <>
          <Texto suave>{ouviu ? 'Toque num quadrado para ouvir só aquele acorde. Depois escolha embaixo o nome dele. Ouvir de novo e trocar não tiram ponto.' : 'Ouça antes de responder. Pode repetir quantas vezes quiser.'}</Texto>
          <View style={estilos.linha}>
            {t.opcoes.map((o, i) => (
              <Pressable key={o.nome} accessibilityRole="button" disabled={!ouviu} aria-disabled={!ouviu} accessibilityLabel={`Escrever ${o.nome}`} onPress={() => escolher(i)}
                style={({ pressed }) => [estilos.opcao, !ouviu && { opacity: 0.5 }, pressed && { opacity: 0.7 }]}>
                <Text style={estilos.rotulo}>{o.nome}</Text>
              </Pressable>
            ))}
          </View>
          <Botao titulo={cheia ? 'Conferir' : 'Escreva todos os acordes'} desabilitado={!cheia} onPress={conferir} />
        </>
      )}
      {conferido && (
        <View style={{ gap: espaco.p }} accessibilityLiveRegion="polite">
          <Texto forte>{acertouTudo ? 'Isso! A cifra está certinha.' : `A cifra é ${escrever(t, 'nome')}`}</Texto>
          {conferido.dica && <Texto>{conferido.dica}</Texto>}
          <Texto suave>{`Em graus: ${escrever(t, 'grau')}. Este caminho serve em qualquer tom.`}</Texto>
          <Botao secundario titulo="Ouvir a cifra certa" onPress={() => tocar(t.certos)} />
          {!acertouTudo && <Botao secundario titulo="Ouvir como você escreveu" onPress={() => tocar(escritos)} />}
          <Botao titulo={etapa + 1 < total ? 'Próximo trecho' : 'Ver resultado'} onPress={() => { silencio(); aoAvancar(); }} />
        </View>
      )}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  lugar: { flexGrow: 1, minHeight: 64, borderRadius: raio.campo, borderWidth: 2, borderColor: cores.campoBorda, backgroundColor: cores.cartao, alignItems: 'center', justifyContent: 'center', padding: 4 },
  daVez: { borderColor: cores.primaria },
  soando: { backgroundColor: cores.primariaClara },
  nome: { fontFamily: fontes.titulo, fontSize: 18, color: cores.texto },
  marca: { fontFamily: fontes.textoForte, fontSize: 14 },
  opcao: { flexGrow: 1, minWidth: 64, minHeight: 48, borderRadius: raio.pilula, backgroundColor: cores.primariaClara, alignItems: 'center', justifyContent: 'center', paddingHorizontal: espaco.p },
  rotulo: { fontFamily: fontes.textoForte, fontSize: 16, color: cores.primariaTexto },
});
