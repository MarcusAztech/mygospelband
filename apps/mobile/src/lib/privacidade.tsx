import { tr } from '@/lib/idioma';
import { Linking } from 'react-native';
import { API_URL } from './api';
import { Botao } from './campos';

/** As páginas ficam na API, abertas sem login: são os mesmos endereços que as lojas pedem. */
export const abrirPagina = (caminho: '/privacidade' | '/termos') =>
  void Linking.openURL(`${API_URL || (typeof window !== 'undefined' ? window.location.origin : '')}${caminho}`);

export function PrivacidadeETermos() {
  return (
    <>
      <Botao secundario titulo={tr('Política de privacidade')} onPress={() => abrirPagina('/privacidade')} />
      <Botao secundario titulo={tr('Termos de uso')} onPress={() => abrirPagina('/termos')} />
    </>
  );
}
