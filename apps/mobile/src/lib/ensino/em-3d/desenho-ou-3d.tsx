import { tr } from '@/lib/idioma';
import { type ReactNode, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Texto } from '../../componentes';
import { Pilulas } from '../../pilulas';
import { espaco, raio } from '../../tema';
import { guardarEm3D, useEm3D } from './escolha';
import type { Vista } from './palco-3d';

/** A pessoa escolhe entre o desenho e o 3D; se o aparelho não abre o 3D, fica o desenho. */
export function DesenhoOu3D({ desenho, em3D: mostrar }: { desenho: ReactNode; em3D: (aoFalhar: () => void) => ReactNode }) {
  const em3D = useEm3D();
  const [falhou, setFalhou] = useState(false);
  return (
    <View style={{ gap: espaco.p }}>
      <Pilulas valor={em3D ? '3d' : 'desenho'} aoEscolher={(v) => { setFalhou(false); guardarEm3D(v === '3d'); }} opcoes={[{ valor: 'desenho', rotulo: tr('Desenho') }, { valor: '3d', rotulo: tr('Em 3D') }]} />
      {em3D && !falhou ? mostrar(() => setFalhou(true)) : desenho}
      {em3D && falhou && <Texto suave>{tr('Este aparelho não conseguiu abrir o 3D. Fica o desenho.')}</Texto>}
    </View>
  );
}

export const VISTAS: { valor: Vista | 'sem-mao'; rotulo: string }[] = [{ valor: 'perto', rotulo: tr('De perto') }, { valor: 'cima', rotulo: tr('De cima') }, { valor: 'inteira', rotulo: tr('Inteiro') }, { valor: 'sem-mao', rotulo: tr('Sem a mão') }];

export const { palco: PALCO } = StyleSheet.create({
  palco: { width: '100%', aspectRatio: 1.35, maxHeight: 460, minHeight: 250, borderRadius: raio.cartao, overflow: 'hidden', backgroundImage: 'radial-gradient(ellipse at 50% 35%, #4a4573 0%, #242142 55%, #14131d 100%)' } as object,
});
