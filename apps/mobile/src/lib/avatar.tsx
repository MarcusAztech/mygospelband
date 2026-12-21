import { Text, View } from 'react-native';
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

export function Avatar({ nome, tamanho = 40 }: { nome: string; tamanho?: number }) {
  const [fundo, letra] = parDoNome(nome);
  return (
    <View aria-hidden style={{ width: tamanho, height: tamanho, borderRadius: tamanho / 2, backgroundColor: fundo,
      alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: fontes.tituloForte, color: letra, fontSize: tamanho * 0.4 }}>{iniciais(nome)}</Text>
    </View>
  );
}
