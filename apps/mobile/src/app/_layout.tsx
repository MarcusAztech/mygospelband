import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ProvedorSessao } from '@/lib/sessao';

export default function RaizLayout() {
  const [cliente] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: 1 } } }));
  return (
    <QueryClientProvider client={cliente}>
      <ProvedorSessao>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false }} />
      </ProvedorSessao>
    </QueryClientProvider>
  );
}
