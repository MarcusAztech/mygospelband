import { tr } from '@/lib/idioma';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { api } from '@/lib/api';
import { Avatar, PixelArt } from '@/lib/avatar';
import { fotoParaAvatar, ORIGENS_SEPARADAS, type OrigemFoto } from '@/lib/avatar-foto';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { useSessao } from '@/lib/sessao';
import { cores, espaco, raio } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Tira ou escolhe uma foto e vira um avatar em pixel art. A foto fica no aparelho; só o desenho vai para o app. */
export default function MeuAvatar() {
  const { token } = useSessao();
  const router = useRouter();
  const cliente = useQueryClient();
  const eu = useQuery({ queryKey: ['eu', token], queryFn: () => api.eu(token!), enabled: !!token });
  const [novo, setNovo] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const atual = eu.data?.usuario.avatar ?? null;
  const nome = eu.data?.usuario.nome ?? '';

  const salvar = useMutation({
    mutationFn: (avatar: string | null) => api.definirAvatar(token!, avatar),
    onSuccess: async () => {
      setNovo(null);
      await cliente.invalidateQueries();
    },
  });

  async function escolher(origem: OrigemFoto = 'galeria') {
    setErro(null);
    const a = await fotoParaAvatar(origem);
    if (a) setNovo(a); else setErro(tr('Não consegui usar essa foto. Confere a permissão e tenta outra?'));
  }

  const mostrar = novo ?? atual;
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Meu avatar'), headerLeft: () => <BotaoVoltar para="/perfil" /> }} />
      <TicoDiz humor="animado">{tr('Manda uma foto que eu te transformo em personagem de videogame. A foto fica só no seu aparelho.')}</TicoDiz>
      <Cartao titulo={novo ? tr('Ficou assim') : tr('Seu avatar')}>
        <View style={estilos.palco}>
          {mostrar ? (
            <View style={estilos.moldura}><PixelArt avatar={mostrar} tamanho={192} /></View>
          ) : <Avatar nome={nome || '?'} tamanho={160} />}
        </View>
        {erro && <Texto>{erro}</Texto>}
        {salvar.isError && <Texto>{salvar.error.message}</Texto>}
        {novo ? (
          <>
            <Botao titulo={tr('Usar este avatar')} onPress={() => salvar.mutate(novo)} carregando={salvar.isPending} />
            <Botao secundario titulo={tr('Tentar outra foto')} onPress={() => void escolher(ORIGENS_SEPARADAS ? 'camera' : 'galeria')} />
          </>
        ) : (
          <>
            {ORIGENS_SEPARADAS ? (
              <>
                <Botao titulo={atual ? tr('Tirar outra foto') : tr('Tirar uma foto')} onPress={() => void escolher('camera')} />
                <Botao secundario titulo={tr('Escolher da galeria')} onPress={() => void escolher('galeria')} />
              </>
            ) : <Botao titulo={atual ? tr('Trocar a foto') : tr('Tirar ou escolher foto')} onPress={() => void escolher()} />}
            {atual && <Botao secundario titulo={tr('Voltar às iniciais')} onPress={() => salvar.mutate(null)} carregando={salvar.isPending} />}
          </>
        )}
        {salvar.isSuccess && !novo && <Botao secundario titulo={tr('Ver no ministério')} onPress={() => router.push('/ministerio')} />}
      </Cartao>
    </Tela>
  );
}

const estilos = StyleSheet.create({
  palco: { alignItems: 'center', paddingVertical: espaco.m },
  moldura: { padding: espaco.m, borderRadius: raio.cartao, backgroundColor: cores.primariaFundo },
});
