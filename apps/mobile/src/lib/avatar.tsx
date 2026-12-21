import { useMemo } from 'react';
import { Text, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { decodificarAvatar, LADO } from './avatar-pixel';
import { fontes } from './tema';

// Pares fundo/letra com bom contraste. A cor sai do nome, então a mesma pessoa
// tem sempre a mesma cor. Quando houver foto (avatar digital), ela entra aqui.
const PARES: [string, string][] = [
  ['#E9E6FF', '#2E27A8'], ['#FDEFC8', '#8A5A00'], ['#DDF3E4', '#1D6B3A'],
  ['#FFE2D6', '#9A3412'], ['#DCEEFF', '#1E4E8C'], ['#F6E0F5', '#7A2A75'],
];

export function iniciais(nome: string) {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return '?';
  const [a, b] = [partes[0]!, partes.length > 1 ? partes[partes.length - 1]! : ''];
  return (a[0]! + (b[0] ?? a[1] ?? '')).toUpperCase();
}

function parDoNome(nome: string) {
  let h = 0;
  for (const c of nome) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PARES[h % PARES.length]!;
}

// Bordas nítidas no navegador (a tipagem do react-native-svg não traz shapeRendering).
const NITIDO = { shapeRendering: 'crispEdges' } as object;

/** Desenha o avatar em pixel art (16x16), juntando pixels vizinhos da mesma cor em cada linha. */
export function PixelArt({ avatar, tamanho }: { avatar: string; tamanho: number }) {
  const blocos = useMemo(() => {
    const d = decodificarAvatar(avatar);
    if (!d) return null;
    const lista: { x: number; y: number; w: number; cor: string }[] = [];
    for (let y = 0; y < LADO; y++) {
      let x = 0;
      while (x < LADO) {
        const p = d.pixels[y * LADO + x];
        let w = 1;
        while (x + w < LADO && d.pixels[y * LADO + x + w] === p) w++;
        if (p !== null && p !== undefined) lista.push({ x, y, w, cor: d.paleta[p]! });
        x += w;
      }
    }
    return lista;
  }, [avatar]);
  if (!blocos) return null;
  return (
    <Svg width={tamanho} height={tamanho} viewBox={`0 0 ${LADO} ${LADO}`} {...NITIDO} aria-hidden>
      {blocos.map((b) => <Rect key={`${b.x}-${b.y}`} x={b.x} y={b.y} width={b.w + 0.02} height={1.02} fill={b.cor} />)}
    </Svg>
  );
}

/** Avatar da pessoa: o pixel art dela, se tiver, ou as iniciais numa bolinha colorida. */
export function Avatar({ nome, tamanho = 40, pixel }: { nome: string; tamanho?: number; pixel?: string | null }) {
  const [fundo, letra] = parDoNome(nome);
  if (pixel && decodificarAvatar(pixel)) {
    return (
      <View aria-hidden style={{ width: tamanho, height: tamanho, borderRadius: tamanho / 2, backgroundColor: fundo, overflow: 'hidden' }}>
        <PixelArt avatar={pixel} tamanho={tamanho} />
      </View>
    );
  }
  return (
    <View aria-hidden style={{ width: tamanho, height: tamanho, borderRadius: tamanho / 2, backgroundColor: fundo,
      alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: fontes.tituloForte, color: letra, fontSize: tamanho * 0.4 }}>{iniciais(nome)}</Text>
    </View>
  );
}
