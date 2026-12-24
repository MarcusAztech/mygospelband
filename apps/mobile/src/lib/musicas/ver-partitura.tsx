import { tr } from '@/lib/idioma';
import type { Partitura } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { createElement, useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { api } from '../api';
import { Pilulas } from '../pilulas';
import { cores, espaco } from '../tema';
import { AbrirPartituras } from './partituras';
import { Aviso } from './campos-musica';

/** A partitura dentro da tela, no navegador. Com mais de uma, a pessoa escolhe a do instrumento dela. */
export function VerPartitura({ partituras, igrejaId, token }: { partituras: Partitura[]; igrejaId: string; token: string }) {
  const [escolhida, setEscolhida] = useState<string | null>(null);
  const p = partituras.find((x) => x.id === escolhida) ?? partituras[0]!;
  const arquivo = useQuery({ queryKey: ['arquivo-partitura', p.id], queryFn: () => api.arquivoDaPartitura(token, igrejaId, p.id), staleTime: Infinity });
  const [endereco, setEndereco] = useState<string | null>(null);
  useEffect(() => {
    if (!arquivo.data) return;
    const url = URL.createObjectURL(arquivo.data);
    setEndereco(url);
    return () => { setEndereco(null); URL.revokeObjectURL(url); };
  }, [arquivo.data]);
  return (
    <View style={{ gap: espaco.p }}>
      {partituras.length > 1 && <Pilulas opcoes={partituras.map((x) => ({ valor: x.id, rotulo: x.nome }))} valor={p.id} aoEscolher={setEscolhida} />}
      {arquivo.isError ? <Aviso>{tr('Não consegui baixar a partitura.')}</Aviso> : !endereco && <ActivityIndicator color={cores.primaria} />}
      {endereco && (p.tipo === 'application/pdf'
        ? createElement('iframe', { src: endereco, title: p.nome, style: { width: '100%', height: '75vh', border: 0, borderRadius: 12 } })
        : createElement('img', { src: endereco, alt: p.nome, style: { width: '100%', borderRadius: 12 } }))}
      {/* Alguns celulares só mostram a primeira página do PDF dentro da tela. */}
      <AbrirPartituras partituras={[p]} igrejaId={igrejaId} token={token} />
    </View>
  );
}
