import { tr } from '@/lib/idioma';
import { AppState } from 'react-native';
import { AudioManager, AudioRecorder } from 'react-native-audio-api';
import { SO_SOM } from './contexto-som.native';
import type { AoQuadro, Entrada } from './entrada-microfone';
import { JanelaDeSom, RelogioDoMicrofone } from './janela-som';
import { audio } from './som';

/** Som e microfone juntos, saindo pela caixa e não pelo alto-falante do ouvido, sem o iPhone tratar a voz. */
const SOM_E_MICROFONE = { ios: { category: 'playAndRecord' as const, mode: 'measurement' as const, options: ['defaultToSpeaker' as const, 'allowBluetoothA2DP' as const, 'mixWithOthers' as const] } };
/** Cerca de 47 leituras por segundo, perto das 60 do navegador. */
const PEDACO = 1024;

/** O microfone do celular, com o mesmo formato do navegador: a cada pedaço novo, o trecho mais recente. */
export async function abrirEntrada(tamanho: number, aoQuadro: AoQuadro): Promise<Entrada> {
  let gravador: AudioRecorder | null = null;
  const desligar = () => {
    gravador?.clearOnAudioReady();
    void gravador?.stop().catch(() => {});
    AudioManager.setSystemOptions(SO_SOM);
  };
  try {
    if ((await AudioManager.requestRecordingPermissions()) !== 'Granted') {
      return { erro: tr('O microfone não foi liberado. Abra os ajustes do celular, procure o MyGospelBand e permita o microfone.') };
    }
    AudioManager.setSystemOptions(SOM_E_MICROFONE);
    await AudioManager.setAudioSessionActivity(true);
    audio();
    gravador = new AudioRecorder({ androidInputPreset: 'voiceRecognition' });
    const janela = new JanelaDeSom(tamanho);
    const relogio = new RelogioDoMicrofone();
    const preparo = gravador.onAudioReady({ sampleRate: AudioManager.getDevicePreferredSampleRate(), bufferLength: PEDACO, channelCount: 1 },
      ({ buffer, when }) => {
        janela.juntar(buffer.getChannelData(0));
        const { t, velho } = relogio.hora(when + buffer.duration, performance.now());
        if (!velho) aoQuadro(janela.buf, buffer.sampleRate, t);
      });
    if (preparo.status === 'error') throw new Error(preparo.message);
    const inicio = await gravador.start();
    if (inicio.status === 'error') throw new Error(inicio.message);
    const aberto = gravador;
    const tela = AppState.addEventListener('change', (estado) => {
      if (estado === 'background') void aberto.pause().catch(() => {});
      else if (estado === 'active' && aberto.isPaused()) { audio(); void aberto.resume().catch(() => {}); }
    });
    return { parar: () => { tela.remove(); desligar(); } };
  } catch {
    desligar();
    return { erro: tr('Não consegui ligar o microfone. Feche outros apps que estejam usando o som e tente de novo.') };
  }
}
