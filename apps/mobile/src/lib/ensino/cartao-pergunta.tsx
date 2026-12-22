import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Botao } from '@/lib/campos';
import { Cartao, Texto } from '@/lib/componentes';
import { tocarAcordes } from '@/lib/ensino/som';
import { sinalDaOpcao, type Som } from '@/lib/ensino/treino-ouvido';
import { Aviso } from '@/lib/musicas/campos-musica';
import { cores, espaco, fontes, raio } from '@/lib/tema';

const MARCA = { certa: '✓', errada: '✕' };

/** O que toda pergunta de ouvido tem na tela. O som de cada opção é de quem usa. */
export interface PerguntaNaTela { pergunta: string; contexto?: string; opcoes: { rotulo: string }[]; certa: number; explicacao: string }

/** Pergunta de ouvido: ouvir, escolher e, depois da resposta, comparar o som das opções. */
export function CartaoPergunta({ p, sons, etapa, total, resposta, aoResponder, aoAvancar }: {
  p: PerguntaNaTela; sons: (opcao: number) => Som[]; etapa: number; total: number; resposta: number | null;
  aoResponder: (opcao: number) => void; aoAvancar: () => void;
}) {
  const [ouviu, setOuviu] = useState(false);
  const [semSom, setSemSom] = useState(false);
  const parar = useRef<(() => void) | null>(null);
  useEffect(() => () => parar.current?.(), []);
  const tocar = (opcao: number) => {
    parar.current?.();
    parar.current = tocarAcordes(sons(opcao));
    if (parar.current) setOuviu(true);
    else setSemSom(true);
  };

  return (
    <Cartao titulo={`Pergunta ${etapa + 1} de ${total}`}>
      <Texto forte>{p.pergunta}</Texto>
      {!!p.contexto && <Texto suave>{p.contexto}</Texto>}
      <Botao variante="ambar" titulo={ouviu ? 'Ouvir de novo' : 'Ouvir'} onPress={() => tocar(p.certa)} />
      {semSom && <Aviso>Este aparelho não toca o som aqui. Abra o app no navegador para treinar o ouvido.</Aviso>}
      <View style={estilos.opcoes}>
        {p.opcoes.map((o, i) => {
          const sinal = sinalDaOpcao(p, resposta, i);
          const estado = sinal === 'certa' ? ', a certa' : sinal === 'errada' ? ', a sua resposta, errada' : '';
          return (
            <Pressable key={o.rotulo} accessibilityRole="button" disabled={!ouviu} aria-disabled={!ouviu}
              accessibilityLabel={resposta === null ? o.rotulo : `Ouvir ${o.rotulo}${estado}`}
              onPress={() => (resposta === null ? aoResponder(i) : tocar(i))}
              style={({ pressed }) => [estilos.opcao, !ouviu && { opacity: 0.5 }, sinal && estilos[sinal], pressed && { backgroundColor: cores.primariaClara }]}>
              <Text style={estilos.rotulo}>{o.rotulo}</Text>
              {sinal && <Text style={[estilos.marca, { color: sinal === 'certa' ? cores.certo : cores.alerta }]}>{MARCA[sinal]}</Text>}
            </Pressable>
          );
        })}
      </View>
      {!ouviu && !semSom && <Texto suave>Ouça antes de responder. Pode repetir quantas vezes quiser.</Texto>}
      {resposta !== null && (
        <View style={{ gap: espaco.p }} accessibilityLiveRegion="polite">
          <Texto forte>{`${resposta === p.certa ? 'Isso!' : 'Quase.'} ${p.explicacao}`}</Texto>
          <Texto suave>Toque nas opções para comparar o som de cada uma.</Texto>
          <Botao titulo={etapa + 1 < total ? 'Próxima pergunta' : 'Ver resultado'} onPress={aoAvancar} />
        </View>
      )}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  opcoes: { gap: espaco.p },
  opcao: {
    minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: espaco.p,
    paddingHorizontal: 16, paddingVertical: 10, borderRadius: raio.pilula, borderWidth: 2, borderColor: cores.campoBorda, backgroundColor: cores.cartao,
  },
  certa: { borderColor: cores.certo },
  errada: { borderColor: cores.alerta },
  rotulo: { flexShrink: 1, fontFamily: fontes.textoForte, fontSize: 16, color: cores.texto },
  marca: { fontFamily: fontes.textoForte, fontSize: 18 },
});
