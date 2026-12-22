import type { CriarNivelamento, InstrumentoEnsino } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { CHAVES_DA_PRATICA } from '@/lib/ensino/dia';
import { INSTRUMENTOS_ENSINO } from '@/lib/ensino/instrumentos';
import { IconeInstrumento } from '@/lib/instrumentos';
import { Pilulas } from '@/lib/pilulas';
import { useSessao } from '@/lib/sessao';
import { cores, fontes } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

const EXPERIENCIAS: { valor: CriarNivelamento['experiencia']; rotulo: string }[] = [
  { valor: 'nunca', rotulo: 'Nunca toquei/cantei' },
  { valor: 'menos_de_1_ano', rotulo: 'Menos de 1 ano' },
  { valor: '1_a_3_anos', rotulo: '1 a 3 anos' },
  { valor: 'mais_de_3_anos', rotulo: 'Mais de 3 anos' },
];
const SIM_NAO = [{ valor: 'sim', rotulo: 'Sim' }, { valor: 'nao', rotulo: 'Não' }] as const;

/** Nivelamento curto: três perguntas por instrumento; o resultado aponta o módulo de entrada. */
export default function TelaNivelamento() {
  const router = useRouter();
  const { token } = useSessao();
  const cliente = useQueryClient();
  const trilhas = useQuery({ queryKey: ['trilhas'], queryFn: api.trilhas });
  const [instrumento, setInstrumento] = useState<InstrumentoEnsino | null>(null);
  const [experiencia, setExperiencia] = useState<CriarNivelamento['experiencia'] | null>(null);
  // Lê cifra ou, na bateria, toca com metrônomo.
  const [base, setBase] = useState<'sim' | 'nao' | null>(null);
  const [tocaNoCulto, setTocaNoCulto] = useState<'sim' | 'nao' | null>(null);

  const nivelar = useMutation({
    mutationFn: () => api.nivelar(token!, { instrumento: instrumento!, experiencia: experiencia!,
      ...(instrumento === 'bateria' ? { tocaComMetronomo: base === 'sim' } : { leCifra: base === 'sim' }), tocaNoCulto: tocaNoCulto === 'sim' }),
    onSuccess: () => Promise.all([['progresso'], ...CHAVES_DA_PRATICA].map((queryKey) => cliente.invalidateQueries({ queryKey }))),
  });
  const pronto = instrumento && experiencia && base && tocaNoCulto;
  const modulo = trilhas.data?.itens.flatMap((t) => t.modulos).find((m) => m.id === nivelar.data?.moduloInicial);

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Nivelamento', headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {!token ? (
        <>
          <TicoDiz humor="desconfiado">Para eu guardar seu nível, preciso saber quem é você. Entra rapidinho com o e-mail.</TicoDiz>
          <Botao titulo="Entrar com e-mail" onPress={() => router.push('/entrar')} />
        </>
      ) : nivelar.data ? (
        <>
          <Cartao destaque titulo={`Nível ${nivelar.data.nivel}`}>
            <Texto claro>{modulo ? `Você começa no módulo "${modulo.titulo}".` : 'Seu ponto de partida está pronto.'}</Texto>
          </Cartao>
          <TicoDiz humor="animado">
            {nivelar.data.nivel === 1 ? 'Começo do começo. Melhor assim do que fingir que sabe.' : 'Pulei o básico para você. Se apertar, volta lá que ninguém fica sabendo.'}
          </TicoDiz>
          {modulo && <Botao titulo={`Começar: ${modulo.aulas[0]!.titulo}`} onPress={() => router.replace(`/aula/${modulo.aulas[0]!.id}`)} />}
          <Botao secundario titulo="Ver a Escola" onPress={() => router.replace('/escola')} />
        </>
      ) : (
        <>
          <TicoDiz humor="sorrindo">Responde com sinceridade. Eu vou descobrir de qualquer jeito no primeiro exercício.</TicoDiz>
          <Cartao titulo="O que você quer aprender?">
            <Pilulas valor={instrumento} aoEscolher={(v) => { setInstrumento(v); setBase(null); }}
              opcoes={(Object.keys(INSTRUMENTOS_ENSINO) as InstrumentoEnsino[]).map((valor) => ({
                valor, rotulo: INSTRUMENTOS_ENSINO[valor].rotulo,
                icone: (a: boolean) => <IconeInstrumento funcao={INSTRUMENTOS_ENSINO[valor].funcao} cor={a ? cores.sobrePrimaria : cores.primariaTexto} tamanho={18} />,
              }))} />
          </Cartao>
          <Cartao titulo="Há quanto tempo você pratica?">
            <Pilulas valor={experiencia} aoEscolher={setExperiencia} opcoes={EXPERIENCIAS} />
          </Cartao>
          <Cartao titulo={instrumento === 'bateria' ? 'Você toca com metrônomo sem se perder?' : 'Você lê cifra (C, G, Am…)?'}>
            <Pilulas valor={base} aoEscolher={setBase} opcoes={[...SIM_NAO]} />
          </Cartao>
          <Cartao titulo="Já toca ou canta no culto?">
            <Pilulas valor={tocaNoCulto} aoEscolher={setTocaNoCulto} opcoes={[...SIM_NAO]} />
          </Cartao>
          {nivelar.isError && <Text style={estilos.erro}>{nivelar.error.message}</Text>}
          <Botao titulo="Ver meu nível" onPress={() => nivelar.mutate()} carregando={nivelar.isPending} desabilitado={!pronto} />
        </>
      )}
    </Tela>
  );
}

const estilos = StyleSheet.create({ erro: { fontFamily: fontes.textoForte, color: cores.alerta } });
