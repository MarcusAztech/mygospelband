import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Cartao, Texto } from '../componentes';
import { escolherVarios } from '../musicas/arquivo-partitura';
import { Acao, Aviso, Fila, Redondo } from '../musicas/campos-musica';
import { duracaoTexto } from '../musicas/dados';
import { Pilulas } from '../pilulas';
import { cores, espaco, fontes } from '../tema';
import { VOLUMES } from './faixas';
import type { useFaixas } from './usar-faixas';

const PASSOS = [-100, -10, 10, 100];

/** Faixas separadas da música: volume de cada uma, mudo e onde está o primeiro tempo. */
export function CartaoFaixas({ f, tocando, mapaCompleto, segundosDoMapa, dividir, aoDividir }: {
  f: ReturnType<typeof useFaixas>; tocando: boolean; mapaCompleto: boolean; segundosDoMapa: number | null;
  dividir: boolean; aoDividir: (sim: boolean) => void;
}) {
  const [apagando, setApagando] = useState<string | null>(null);
  if (!f.disponivel) return null;
  const tem = f.faixas.length > 0;
  return (
    <Cartao titulo="Faixas separadas">
      {!tem && !f.abrindo && <Texto suave>Baixo, teclado, coro: coloque os áudios que a igreja comprou ou gravou e eles tocam junto com o clique. Ficam só neste navegador e na sua conta; ninguém mais recebe.</Texto>}
      {f.faixas.map((x) => (
        <View key={x.id} style={estilos.faixa}>
          <Text style={[estilos.nome, !tocando && estilos.nomeSozinho, x.muda && { color: cores.textoSuave }]} numberOfLines={1}>{x.nome}</Text>
          <Pilulas valor={x.muda ? 'muda' : null} aoEscolher={() => f.mudar(x.id, { muda: !x.muda })} opcoes={[{ valor: 'muda', rotulo: x.muda ? 'Calada' : 'Calar' }]} />
          <Redondo rotulo={`Abaixar ${x.nome}`} texto="−" aoTocar={() => f.mudar(x.id, { volume: Math.max(0, x.volume - 1) })} />
          <Text style={estilos.volume} accessibilityLabel={`Volume ${x.volume} de ${VOLUMES}`}>{x.volume}</Text>
          <Redondo rotulo={`Aumentar ${x.nome}`} texto="+" aoTocar={() => f.mudar(x.id, { volume: Math.min(VOLUMES, x.volume + 1) })} />
          {!tocando && <Redondo rotulo={`Apagar ${x.nome}`} texto="✕" alerta aoTocar={() => setApagando(x.id)} />}
          {!tocando && apagando === x.id && (
            <View style={{ width: '100%' }}><Fila>
              <Acao alerta titulo={`Apagar "${x.nome}" deste aparelho`} aoTocar={() => { setApagando(null); void f.apagar(x.id); }} />
              <Acao titulo="Deixar" aoTocar={() => setApagando(null)} />
            </Fila></View>
          )}
        </View>
      ))}
      {f.abrindo && <View style={estilos.linha}><ActivityIndicator color={cores.primaria} /><Texto suave>Preparando as faixas…</Texto></View>}
      {f.erro && <Aviso>{f.erro}</Aviso>}
      {!tocando && !f.abrindo && <Acao titulo={tem ? 'Colocar mais faixas' : 'Escolher os áudios'} aoTocar={() => { void escolherVarios('audio/*').then((a) => { if (a.length) void f.colocar(a); }); }} />}
      {tem && !mapaCompleto && <Aviso>Para tocar as faixas, diga no mapa da música quantos compassos tem cada parte. Sem isso, o app não sabe em que ponto do áudio a banda está.</Aviso>}
      {tem && mapaCompleto && (
        <>
          <Texto forte>{`O primeiro tempo está em ${(f.comeco / 1000).toFixed(2).replace('.', ',')} s do áudio`}</Texto>
          <Fila>
            {PASSOS.map((p) => <Acao key={p} titulo={`${p > 0 ? '+' : '−'}${Math.abs(p)} ms`} rotulo={`${p > 0 ? 'Mais' : 'Menos'} ${Math.abs(p)} milissegundos`} aoTocar={() => f.acertarComeco(f.comeco + p)} />)}
            <Acao titulo="+1 s" rotulo="Mais um segundo" aoTocar={() => f.acertarComeco(f.comeco + 1000)} />
            <Acao titulo="−1 s" rotulo="Menos um segundo" aoTocar={() => f.acertarComeco(f.comeco - 1000)} />
          </Fila>
          <Texto suave>Comece a música e mexa aqui até o áudio bater com o clique. O áudio precisa ter o mesmo BPM do cadastro e seguir a ordem do mapa.</Texto>
          {segundosDoMapa !== null && f.segundos > 0 && Math.abs(f.segundos - f.comeco / 1000 - segundosDoMapa) > 15 && (
            <Aviso>{`O áudio tem ${duracaoTexto(Math.round(f.segundos))} e o mapa dá ${duracaoTexto(segundosDoMapa)}. Confira o BPM e as partes.`}</Aviso>
          )}
          <Pilulas valor={dividir ? 'dividir' : null} aoEscolher={() => aoDividir(!dividir)} opcoes={[{ valor: 'dividir', rotulo: `${dividir ? '✓ ' : ''}Clique na esquerda, faixas na direita` }]} />
          {dividir && <Texto suave>Para ligar na mesa: o lado esquerdo vai só para o fone da banda, o direito para as caixas. A voz do aparelho sai nos dois lados, então ela fica desligada.</Texto>}
        </>
      )}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  faixa: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: espaco.p },
  nome: { flexGrow: 1, flexBasis: 90, fontFamily: fontes.textoForte, fontSize: 15, color: cores.texto },
  /** Parado há também o botão de apagar, e tudo numa linha só não cabe em 390 px. */
  nomeSozinho: { flexBasis: '100%' },
  volume: { minWidth: 22, textAlign: 'center', fontFamily: fontes.titulo, fontSize: 16, color: cores.texto },
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p },
});
