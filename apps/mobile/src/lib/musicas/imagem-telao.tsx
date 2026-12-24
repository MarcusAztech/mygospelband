import { tr } from '@/lib/idioma';
import { type ImagemTelao, TAMANHO_MAXIMO_IMAGEM_TELAO } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { Texto } from '../componentes';
import { cores, espaco, fontes } from '../tema';
import { escolherArquivo, paraBase64, reduzirFoto, temArquivos } from './arquivo-partitura';
import { Acao, Aviso } from './campos-musica';
import { BRANCO } from './tela-telao';
import { fundoDaImagem, type TelaTelao, type VisualTelao } from './telao';
import { pressionado } from '@/lib/acessivel';

/** Baixa a imagem da tela uma vez e guarda enquanto o app está aberto: a troca de letra não pisca. */
export function useImagemTelao(token: string | null, igrejaId: string | undefined, tela: TelaTelao | null): string | undefined {
  const id = tela?.imagem;
  const q = useQuery({
    queryKey: ['telao-arquivo', igrejaId, id],
    queryFn: async () => { const b = await api.arquivoDaImagemTelao(token!, igrejaId!, id!); return `data:${b.type || 'image/jpeg'};base64,${await paraBase64(b)}`; },
    enabled: !!token && !!igrejaId && !!id, staleTime: Infinity, gcTime: Infinity,
  });
  return q.data;
}

async function preparar(arquivo: File) {
  if (!arquivo.type.startsWith('image/')) throw new Error(tr('Escolha uma imagem.'));
  let foto = await reduzirFoto(arquivo, 1920, 0.8);
  if (foto.size > TAMANHO_MAXIMO_IMAGEM_TELAO) foto = await reduzirFoto(arquivo, 1600, 0.6);
  if (foto.size > TAMANHO_MAXIMO_IMAGEM_TELAO) throw new Error(tr('A imagem ficou pesada demais. Escolha outra.'));
  const nome = arquivo.name.replace(/\.[^.]+$/, '').trim().slice(0, 80);
  return { nome: nome.length < 2 ? tr('Imagem') : nome, arquivo: await paraBase64(foto), miniatura: await paraBase64(await reduzirFoto(arquivo, 160, 0.6)) };
}

/** As imagens da igreja, para escolher o fundo, guardar outra ou apagar. */
export function ImagensDoTelao({ token, igrejaId, lider, visual, aoMudar }: {
  token: string; igrejaId: string; lider: boolean; visual: VisualTelao; aoMudar: (v: VisualTelao) => void;
}) {
  const cliente = useQueryClient();
  const chave = ['telao-imagens', igrejaId];
  const [certeza, setCerteza] = useState<string | null>(null);
  const lista = useQuery({ queryKey: chave, queryFn: () => api.imagensTelao(token, igrejaId) });
  const guardar = useMutation({
    mutationFn: async () => { const i = await escolherArquivo('image/*', preparar); return i && api.guardarImagemTelao(token, igrejaId, i); },
    onSuccess: (i) => { if (i) { void cliente.invalidateQueries({ queryKey: chave }); aoMudar({ ...visual, fundo: fundoDaImagem(i.id) }); } },
  });
  const apagar = useMutation({
    mutationFn: (i: ImagemTelao) => api.apagarImagemTelao(token, igrejaId, i.id),
    onSuccess: () => { setCerteza(null); aoMudar({ ...visual, fundo: 'preto' }); void cliente.invalidateQueries({ queryKey: chave }); },
  });
  const itens = lista.data?.itens ?? [];
  const escolhida = itens.find((i) => fundoDaImagem(i.id) === visual.fundo);
  const erro = lista.error ?? guardar.error ?? apagar.error;
  return (
    <View style={{ gap: espaco.p }}>
      {itens.length > 0 && (
        <View style={estilos.fila}>
          {itens.map((i) => (
            <Pressable key={i.id} accessibilityRole="button" accessibilityLabel={tr('Fundo: imagem {0}', i.nome)} {...pressionado(i === escolhida)}
              onPress={() => { setCerteza(null); aoMudar({ ...visual, fundo: fundoDaImagem(i.id) }); }} style={[estilos.imagem, i === escolhida && { borderColor: cores.primaria }]}>
              <Image source={{ uri: `data:image/jpeg;base64,${i.miniatura}` }} resizeMode="cover" accessible={false} style={StyleSheet.absoluteFill} />
              {i === escolhida && <View style={estilos.marca}><Text style={estilos.textoMarca}>✓</Text></View>}
            </Pressable>
          ))}
        </View>
      )}
      {temArquivos ? <Acao titulo={guardar.isPending ? tr('Guardando…') : tr('Usar uma imagem')} aoTocar={() => { if (!guardar.isPending) guardar.mutate(); }} />
        : <Texto suave>{tr('Para guardar uma imagem nova, abra o app pelo navegador.')}</Texto>}
      {lider && escolhida && (
        <Acao alerta titulo={certeza === escolhida.id ? tr('Toque de novo para apagar') : tr('Apagar {0}', escolhida.nome)}
          aoTocar={() => { if (certeza === escolhida.id) apagar.mutate(escolhida); else setCerteza(escolhida.id); }} />
      )}
      {erro && <Aviso>{erro.message}</Aviso>}
      <Texto suave>{tr('Use fotos da igreja ou imagens que vocês possam usar. O app escurece a imagem para a letra aparecer bem.')}</Texto>
    </View>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  imagem: { width: 84, height: 52, borderRadius: 12, borderWidth: 3, borderColor: cores.campoBorda, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  marca: { width: 26, height: 26, borderRadius: 13, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
  textoMarca: { fontFamily: fontes.textoForte, fontSize: 15, color: BRANCO },
});
