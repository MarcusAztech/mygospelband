import { configurarCordas, escrever, ler, type Mensagem } from '@mgb/protocolo';

export const NOME = 'MyGospelBand Módulo';

export interface Porta { enviar: (m: Mensagem) => void; fechar: () => void }

/** Abre uma porta MIDI virtual: o navegador enxerga o módulo como enxergaria um teclado. Só Linux e Mac têm isso. */
export async function abrirPorta(aoReceber: (m: Mensagem) => void): Promise<Porta> {
  if (process.platform === 'win32') throw new Error('o Windows não deixa um programa criar porta MIDI por esta biblioteca');
  const { Input, Output } = await import('@julusian/midi');
  const saida = new Output();
  const entrada = new Input();
  // Sem isto a biblioteca joga fora o SysEx, onde vão os comandos.
  entrada.ignoreTypes(false, false, true);
  entrada.on('message', (_, bytes) => { const m = ler(bytes); if (m) aoReceber(m); });
  saida.openVirtualPort(NOME);
  entrada.openVirtualPort(NOME);
  configurarCordas().forEach((b) => saida.sendMessage([...b]));
  return {
    enviar: (m) => saida.sendMessage([...escrever(m)]),
    fechar: () => { entrada.closePort(); saida.closePort(); },
  };
}
