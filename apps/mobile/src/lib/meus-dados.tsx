import { tr } from '@/lib/idioma';
import { useState } from 'react';
import { Platform, Share, View } from 'react-native';
import { baixarTexto } from './api';
import { Botao } from './campos';
import { Texto } from './componentes';
import { espaco } from './tema';

/** LGPD: a pessoa leva tudo o que fez no app, num arquivo JSON. No celular, vai pelo compartilhar. */
export function BaixarMeusDados({ token }: { token: string }) {
  const [erro, setErro] = useState<string | null>(null);
  const [baixando, setBaixando] = useState(false);
  const baixar = async () => {
    setErro(null); setBaixando(true);
    try {
      const json = await baixarTexto(token, '/v1/eu/dados');
      const nome = `meus-dados-mygospelband-${new Date().toISOString().slice(0, 10)}.json`;
      if (Platform.OS === 'web') {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([json], { type: 'application/json;charset=utf-8' }));
        a.download = nome;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      } else {
        await Share.share({ title: nome, message: json });
      }
    } catch (e) { setErro((e as Error).message); } finally { setBaixando(false); }
  };
  return (
    <View style={{ gap: espaco.p }}>
      <Botao secundario titulo={tr('Baixar todos os meus dados')} onPress={() => void baixar()} carregando={baixando} />
      {erro && <Texto>{erro}</Texto>}
    </View>
  );
}
