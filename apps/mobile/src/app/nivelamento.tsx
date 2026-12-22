import type { CriarNivelamento, InstrumentoEnsino, ResultadoProva } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { CHAVES_DA_PRATICA, DO_TREINO_DA_MUSICA } from '@/lib/ensino/dia';
import { INSTRUMENTOS_ENSINO } from '@/lib/ensino/instrumentos';
import { ProvaTocada } from '@/lib/ensino/prova';
import { instrumentoDeclarado } from '@/lib/ensino/treino';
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

const FALA_DA_PROVA = {
  [-1]: 'Tocando a história foi outra. Tudo bem: começando aqui você firma o que faltou.',
  0: 'Confirmado: você toca o que disse que toca. Isso é raro.',
  1: 'Você toca mais do que disse. Modéstia também conta ponto.',
};

/** Nivelamento curto: três perguntas por instrumento e, se a pessoa quiser, a prova tocada. O resultado aponta o módulo de entrada. */
export default function TelaNivelamento() {
  const router = useRouter();
  const { token } = useSessao();
  const cliente = useQueryClient();
  const trilhas = useQuery({ queryKey: ['trilhas'], queryFn: api.trilhas });
  const eu = useQuery({ queryKey: ['eu', token], queryFn: () => api.eu(token!), enabled: !!token });
  const progresso = useQuery({ queryKey: ['progresso'], queryFn: () => api.progresso(token!), enabled: !!token });
  const [escolhido, setInstrumento] = useState<InstrumentoEnsino | null>(null);
  // Na primeira vez, já vem marcado o que a pessoa disse tocar ao entrar na igreja.
  const instrumento = escolhido ?? (progresso.data?.niveis.length === 0 ? instrumentoDeclarado(eu.data?.igrejas) : null);
  const [experiencia, setExperiencia] = useState<CriarNivelamento['experiencia'] | null>(null);
  // Lê cifra ou, na bateria, toca com metrônomo.
  const [base, setBase] = useState<'sim' | 'nao' | null>(null);
  const [tocaNoCulto, setTocaNoCulto] = useState<'sim' | 'nao' | null>(null);

  const nivelar = useMutation({
    mutationFn: (prova?: ResultadoProva[]) => api.nivelar(token!, { instrumento: instrumento!, experiencia: experiencia!,
      ...(instrumento === 'bateria' ? { tocaComMetronomo: base === 'sim' } : { leCifra: base === 'sim' }), tocaNoCulto: tocaNoCulto === 'sim', prova }),
    onSuccess: () => Promise.all([...[['progresso'], ...CHAVES_DA_PRATICA].map((queryKey) => ({ queryKey })), DO_TREINO_DA_MUSICA].map((f) => cliente.invalidateQueries(f))),
  });
  const [provando, setProvando] = useState(false);
  /** Nível que saiu só das respostas: diz por onde a prova começa. */
  const [respondido, setRespondido] = useState<number | null>(null);
  const comecarProva = () => { setRespondido(nivelar.data!.nivel); setProvando(true); };
  const terminarProva = (prova: ResultadoProva[]) => { setProvando(false); nivelar.mutate(prova); };
  const provado = !!nivelar.variables;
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
      ) : provando ? (
        <ProvaTocada instrumento={instrumento!} sugerido={respondido!} aoTerminar={terminarProva} aoDesistir={() => setProvando(false)} />
      ) : provado && !nivelar.data ? (
        nivelar.isError ? (
          <>
            <Text style={estilos.erro}>{`Não consegui guardar a prova. ${nivelar.error.message}`}</Text>
            <Botao titulo="Guardar de novo" onPress={() => nivelar.mutate(nivelar.variables)} />
          </>
        ) : <ActivityIndicator />
      ) : nivelar.data ? (
        <>
          <Cartao destaque titulo={`Nível ${nivelar.data.nivel}`}>
            <Texto claro>{modulo ? `Você começa no módulo "${modulo.titulo}".` : 'Seu ponto de partida está pronto.'}</Texto>
          </Cartao>
          <TicoDiz humor="animado">
            {provado ? FALA_DA_PROVA[Math.sign(nivelar.data.nivel - respondido!) as -1 | 0 | 1]
              : nivelar.data.nivel === 1 ? 'Começo do começo. Melhor assim do que fingir que sabe.' : 'Pulei o básico para você. Se apertar, volta lá que ninguém fica sabendo.'}
          </TicoDiz>
          {!provado && experiencia !== 'nunca' && (
            <Cartao titulo="Quer confirmar tocando?">
              <Texto>Um ou dois exercícios curtos. O que você tocar vale mais do que as respostas.</Texto>
              <Botao variante="ambar" titulo="Fazer a prova tocada" onPress={comecarProva} />
            </Cartao>
          )}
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
          <Botao titulo="Ver meu nível" onPress={() => { setInstrumento(instrumento); nivelar.mutate(undefined); }} carregando={nivelar.isPending} desabilitado={!pronto} />
        </>
      )}
    </Tela>
  );
}

const estilos = StyleSheet.create({ erro: { fontFamily: fontes.textoForte, color: cores.alerta } });
