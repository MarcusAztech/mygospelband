import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { Pilulas } from './pilulas';
import { espaco } from './tema';

/** Uma parte da página. Só é montada quando abrem; depois fica escondida, para não perder o que foi digitado. */
export interface Parte<T extends string> { valor: T; rotulo: string; conteudo: ReactNode }

/** Divide uma página comprida em partes, escolhidas por toque. Nada sai da página: só muda o que aparece. */
export function AbasDaPagina<T extends string>({ partes, inicial }: { partes: Parte<T>[]; inicial: T }) {
  const [aberta, setAberta] = useState<T>(inicial);
  const [vistas, setVistas] = useState<ReadonlySet<T>>(() => new Set([inicial]));
  return (
    <>
      <Pilulas opcoes={partes.map(({ valor, rotulo }) => ({ valor, rotulo }))} valor={aberta}
        aoEscolher={(v) => { setAberta(v); setVistas((antes) => new Set(antes).add(v)); }} />
      {partes.map((p) => vistas.has(p.valor) && (
        <View key={p.valor} style={{ gap: espaco.m, display: p.valor === aberta ? 'flex' : 'none' }}>{p.conteudo}</View>
      ))}
    </>
  );
}
