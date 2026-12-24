import { tr } from '@/lib/idioma';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { cores, espaco, fontes, raio } from '../tema';

const SO_WEB = { cursor: 'pointer', userSelect: 'none', touchAction: 'none' } as object;

/** O quadro grande dos treinos de tempo. Com `aoBater`, vale o toque e a barra de espaço; sem, só mostra. */
export function AreaDeBater({ sinal, texto, aoBater }: { sinal: string; texto: string; aoBater?: () => void }) {
  useEffect(() => {
    if (!aoBater || typeof window === 'undefined' || !window.addEventListener) return;
    const aoApertar = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      e.preventDefault();
      if (!e.repeat) aoBater();
    };
    window.addEventListener('keydown', aoApertar);
    return () => window.removeEventListener('keydown', aoApertar);
  }, [aoBater]);
  const dentro = (
    <>
      <Text style={estilos.sinal}>{sinal}</Text>
      <Text style={estilos.texto} accessibilityLiveRegion="polite">{texto}</Text>
    </>
  );
  if (!aoBater) return <View style={estilos.area}>{dentro}</View>;
  return (
    <View role="button" aria-label={tr('Bater')} style={[estilos.area, estilos.valendo, SO_WEB]} onPointerDown={(e) => { e.preventDefault?.(); aoBater(); }}>
      {dentro}
    </View>
  );
}

const estilos = StyleSheet.create({
  area: { minHeight: 200, borderRadius: raio.destaque, backgroundColor: cores.primariaClara, alignItems: 'center', justifyContent: 'center', padding: espaco.m, borderWidth: 3, borderColor: cores.primariaClara },
  valendo: { borderColor: cores.primaria },
  sinal: { fontFamily: fontes.tituloForte, fontSize: 64, color: cores.primariaTexto },
  texto: { fontFamily: fontes.textoForte, fontSize: 17, color: cores.primariaTexto, textAlign: 'center' },
});
