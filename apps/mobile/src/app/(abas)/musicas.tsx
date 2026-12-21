import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Campo } from '@/lib/campos';
import { Cartao, Etiqueta, Tela, Texto } from '@/lib/componentes';
import { cores, espaco, fontes } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';

const nomeCamada = { nosso: 'Nosso', comunidade: 'Da comunidade', igreja: 'Da igreja' } as const;
const tomCamada = { nosso: 'marca', comunidade: 'neutro', igreja: 'ambar' } as const;

export default function Musicas() {
  const musicas = useQuery({ queryKey: ['musicas'], queryFn: api.musicas });
  const [busca, setBusca] = useState('');
  const lista = useMemo(() => {
    const t = busca.trim().toLowerCase();
    const itens = musicas.data?.itens ?? [];
    return t ? itens.filter((m) => m.titulo.toLowerCase().includes(t) || m.autores.join(' ').toLowerCase().includes(t)) : itens;
  }, [busca, musicas.data]);

  return (
    <Tela titulo="Músicas" subtitulo="Catálogo oficial e da comunidade">
      <Campo value={busca} onChangeText={setBusca} placeholder="Buscar música ou artista…" autoCorrect={false} />
      {musicas.isPending && <ActivityIndicator color={cores.primaria} />}
      {musicas.isError && <Cartao><Texto>Não consegui carregar o catálogo. Confira a internet e tente de novo.</Texto></Cartao>}
      {musicas.data?.itens.length === 0 && (
        <TicoDiz>O catálogo ainda tá vazio. As primeiras músicas vêm com a Igreja Cen.</TicoDiz>
      )}
      {musicas.data && musicas.data.itens.length > 0 && lista.length === 0 && <Texto suave>Nada com esse nome.</Texto>}
      {lista.map((m) => (
        <Cartao key={m.id}>
          <View style={estilos.linha}>
            <View style={estilos.tom}><Text style={estilos.textoTom}>{m.tomOriginal ?? '–'}</Text></View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={estilos.titulo} numberOfLines={1}>{m.titulo}</Text>
              <Texto suave>{[m.autores.join(', '), m.bpm && `${m.bpm} BPM`].filter(Boolean).join(' · ') || ' '}</Texto>
            </View>
            <Etiqueta tom={tomCamada[m.camada]}>{nomeCamada[m.camada]}</Etiqueta>
          </View>
        </Cartao>
      ))}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.m - 4 },
  tom: { width: 44, height: 44, borderRadius: 14, backgroundColor: cores.primariaClara, alignItems: 'center', justifyContent: 'center' },
  textoTom: { fontFamily: fontes.titulo, color: cores.primariaTexto, fontSize: 16 },
  titulo: { fontFamily: fontes.textoForte, fontSize: 16, color: cores.texto },
});
