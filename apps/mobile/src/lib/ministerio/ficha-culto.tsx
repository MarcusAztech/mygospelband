import { tr } from '@/lib/idioma';
import { useState } from 'react';
import { Platform, View } from 'react-native';
import { baixarTexto } from '../api';
import { Botao } from '../campos';
import { Texto } from '../componentes';

/**
 * "Imprimir a ficha": equipe, músicas com tom e mapa, roteiro com horários e tarefas numa folha só,
 * para a mesa de som ou o mural. Só no navegador (no celular, o resumo vai pelo WhatsApp).
 */
export function ImprimirFicha({ cultoId, igrejaId, token }: { cultoId: string; igrejaId: string; token: string }) {
  const [erro, setErro] = useState<string | null>(null);
  if (Platform.OS !== 'web') return null;
  const imprimir = async () => {
    setErro(null);
    const janela = window.open('', '_blank'); // abre já no toque, senão o navegador bloqueia
    try {
      const folha = await baixarTexto(token, `/v1/igrejas/${igrejaId}/cultos/${cultoId}/ficha?formato=html`);
      janela?.document.open(); janela?.document.write(folha); janela?.document.close();
    } catch (e) { janela?.close(); setErro((e as Error).message); }
  };
  return (
    <View style={{ gap: 6 }}>
      <Botao secundario titulo={tr('🖨️ Imprimir a ficha do encontro')} onPress={() => void imprimir()} />
      {erro && <Texto suave>{erro}</Texto>}
    </View>
  );
}
