import { mapaEscrito, type ParteMapa } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { Campo } from '../campos';
import { Texto } from '../componentes';
import { dataBonita } from '../datas';
import { cores, espaco, fontes } from '../tema';
import { arranjoOuNulo, arranjosUsados, MAXIMO_DE_PARTES, porNoFim } from './arranjo';
import { Acao, Fila, mover, PARTES, Redondo } from './campos-musica';
import { aproveitar, lerMapaEscrito } from './mapa-da-cifra';

/** Muda a ordem e as repetições das partes só neste repertório. Nulo = segue o mapa da versão. */
export function Arranjo({ valor, daVersao, versaoId, titulo, igrejaId, token, aoMudar }: { valor: ParteMapa[] | null; daVersao: ParteMapa[]; versaoId: string; titulo: string; igrejaId: string; token: string; aoMudar: (a: ParteMapa[] | null) => void }) {
  const [aberto, setAberto] = useState(false);
  const [escrito, setEscrito] = useState<string | null>(null);
  const atual = valor ?? daVersao;
  const outros = useQuery({ queryKey: ['repertorios', igrejaId], queryFn: () => api.repertorios(token, igrejaId), enabled: aberto });
  const lido = lerMapaEscrito(escrito ?? '');
  const mudar = (novo: ParteMapa[]) => aoMudar(arranjoOuNulo(novo, daVersao));
  if (!aberto) {
    return (
      <>
        <Acao titulo="Arranjo" rotulo={`Mudar o arranjo de ${titulo} neste repertório`} aoTocar={() => setAberto(true)} />
        {valor && <View style={estilos.inteira}><Texto suave>{`Arranjo só daqui: ${mapaEscrito(valor)}`}</Texto></View>}
      </>
    );
  }
  // As partes da música vêm primeiro; as outras continuam à mão.
  const opcoes = [...new Set([...daVersao.map((p) => p.parte), ...PARTES])];
  const usados = arranjosUsados(outros.data?.itens ?? [], versaoId, atual);
  return (
    <View style={estilos.quadro}>
      <Texto suave>{`${atual.length === 0 ? 'Toque nas partes na ordem em que a banda vai tocar.' : 'Mude a ordem e as repetições.'} Vale só neste repertório. A versão da igreja não muda.`}</Texto>
      {usados.length > 0 && (
        <>
          <Texto forte>Usado em outros repertórios</Texto>
          {usados.map((u, n) => (
            <View key={n} style={estilos.linha}>
              <View style={{ flex: 1 }}>
                <Texto>{mapaEscrito(u.arranjo)}</Texto>
                <Texto suave>{u.data ? dataBonita(u.data) : `No repertório ${u.nome}`}</Texto>
              </View>
              <Acao titulo="Usar" rotulo={`Usar o arranjo ${mapaEscrito(u.arranjo)}`} aoTocar={() => { mudar(u.arranjo); setEscrito(null); }} />
            </View>
          ))}
        </>
      )}
      {atual.map((p, n) => (
        <View key={n} style={estilos.linha}>
          <Text style={estilos.parte}>{`${n + 1}. ${p.parte}`}</Text>
          <Redondo rotulo={`Menos vezes: ${p.parte}`} texto="−" aoTocar={() => mudar(atual.map((x, k) => (k === n ? { ...x, vezes: Math.max(1, x.vezes - 1) } : x)))} />
          <Text style={estilos.vezes}>{`${p.vezes}x`}</Text>
          <Redondo rotulo={`Mais vezes: ${p.parte}`} texto="+" aoTocar={() => mudar(atual.map((x, k) => (k === n ? { ...x, vezes: Math.min(16, x.vezes + 1) } : x)))} />
          <Redondo rotulo={`Subir ${p.parte}`} texto="↑" aoTocar={() => mudar(mover(atual, n, n - 1))} />
          {/* A última não sai: sem nenhuma parte, voltaria o mapa inteiro da versão. */}
          {atual.length > 1 && <Redondo rotulo={`Tirar ${p.parte}`} texto="✕" alerta aoTocar={() => mudar(atual.filter((_, k) => k !== n))} />}
        </View>
      ))}
      {atual.length < MAXIMO_DE_PARTES && <Fila>{opcoes.map((parte) => <Acao key={parte} titulo={`+ ${parte}`} aoTocar={() => mudar(porNoFim(atual, parte, daVersao))} />)}</Fila>}
      {escrito !== null && (
        <>
          <Campo value={escrito} onChangeText={setEscrito} multiline accessibilityLabel={`Arranjo escrito de ${titulo}`} placeholder="Intro, Verso, Refrão 2x, Ponte 4x, Refrão 3x" />
          {lido.length > 0 && <Texto suave>{mapaEscrito(lido)}</Texto>}
        </>
      )}
      <Fila>
        {escrito === null ? <Acao titulo="Escrever de uma vez" aoTocar={() => setEscrito('')} />
          : lido.length > 0 && <Acao titulo="Usar este arranjo" aoTocar={() => { mudar(aproveitar(lido, daVersao)); setEscrito(null); }} />}
        {valor && <Acao titulo="Voltar ao da versão" aoTocar={() => { aoMudar(null); setEscrito(null); }} />}
        <Acao titulo="Fechar" rotulo={`Fechar o arranjo de ${titulo}`} aoTocar={() => { setAberto(false); setEscrito(null); }} />
      </Fila>
    </View>
  );
}

const estilos = StyleSheet.create({
  inteira: { width: '100%' },
  quadro: { width: '100%', gap: espaco.p },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  parte: { flex: 1, fontFamily: fontes.textoForte, fontSize: 15, color: cores.texto },
  vezes: { minWidth: 24, textAlign: 'center', fontFamily: fontes.textoForte, color: cores.texto },
});
