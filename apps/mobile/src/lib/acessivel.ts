import { Platform } from 'react-native';

/**
 * Botão que fica ligado ou desligado (pílula, nota, aba). O navegador ignora `accessibilityState`:
 * sem isto, o leitor de tela lê o nome do botão e não diz qual está escolhido.
 */
export const pressionado = (sim: boolean) =>
  (Platform.OS === 'web' ? { 'aria-pressed': sim } : { accessibilityState: { selected: sim } });
