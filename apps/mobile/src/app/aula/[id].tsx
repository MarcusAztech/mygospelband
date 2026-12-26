import { tr } from '@/lib/idioma';
import { NOTA_PARA_CONCLUIR } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Etiqueta, Tela, Texto } from '@/lib/componentes';
import { nomeNaAula } from '@/lib/ensino/avaliacao';
import { avaliacoesParaEnviar, type Avaliado } from '@/lib/ensino/confianca';
import { AvisarErro } from '@/lib/ensino/avisar-erro';
import { eTrecho, EtapasDaAula } from '@/lib/ensino/etapas-da-aula';
import { GuiaDaAula } from '@/lib/ensino/guia-da-aula';
import { ImprimirAula } from '@/lib/ensino/imprimir-aula';
import { AnotacaoDaAula } from '@/lib/ensino/caderno';
import { ConviteProfessor } from '@/lib/ensino/convite-professor';
import { CHAVES_DA_PRATICA, DO_TREINO_DA_MUSICA } from '@/lib/ensino/dia';
import { comparaComMelhor, jaFezEstaAula } from '@/lib/ensino/melhor-nota';
import { ferramentaDaAula } from '@/lib/ensino/ferramenta-da-aula';
import { faltaNoModulo, moduloDaAula } from '@/lib/ensino/modulo-inteiro';
import { NoInstrumento } from '@/lib/ensino/no-instrumento';
import { OuvirTexto } from '@/lib/ensino/ouvir-texto';
import { PalavrasDaAula } from '@/lib/ensino/palavras-da-aula';
import { FirmarAula, SeguirTreino } from '@/lib/ensino/treino-de-hoje';
import { BarraProgresso, CartaoExercicio, mediaDasNotas } from '@/lib/ensino/passo';
import { etapaSeguinte, exerciciosFracos, tituloDeRefazer } from '@/lib/ensino/refazer';
import { Festa } from '@/lib/movimento/festa';
import { NumeroVivo } from '@/lib/movimento/medida';
import { useSessao } from '@/lib/sessao';
import { cores, fontes } from '@/lib/tema';
import { filaDeNotas } from '@/lib/ensino/fila-de-notas';
import { aulaNoMeio, useParada } from '@/lib/ensino/guardar-parada';
import { NotasEsperando } from '@/lib/ensino/guardar-nota';
import type { Parada } from '@/lib/ensino/onde-parou';
import { Aviso } from '@/lib/musicas/campos-musica';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Uma aula: teoria curta, exercícios avaliados na hora e o resultado. */
export default function TelaAula() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { token } = useSessao();
  const cliente = useQueryClient();
  const aula = useQuery({ queryKey: ['aula', id], queryFn: () => api.aula(id) });
  const trilhas = useQuery({ queryKey: ['trilhas'], queryFn: api.trilhas });
  const progresso = useQuery({ queryKey: ['progresso'], queryFn: () => api.progresso(token!), enabled: !!token });
  const jaFez = token ? progresso.data?.aulas.find((a) => a.aulaId === id) : undefined;
  const [etapa, setEtapa] = useState(-1); // -1 teoria; 0..n-1 exercício; n resultado
  const [notas, setNotas] = useState<(Avaliado | null)[]>([]);
  const [refazendo, setRefazendo] = useState<number[] | null>(null); // só estes exercícios, com as outras notas mantidas
  const [entendeu, setEntendeu] = useState<string>(); // o id da aula cuja explicação já passou
  const [antes, setAntes] = useState<number>(); // a melhor nota antes desta tentativa
  const melhorAqui = useRef<number | undefined>(undefined); // sem internet, o progresso só muda depois
  const aparelho = useRef<string | undefined>(undefined);

  const enviar = useMutation({
    networkMode: 'always', // sem internet também roda: a nota fica no aparelho
    mutationFn: (nota: number) => filaDeNotas.enviarOuGuardar(token!, 'aula', [id], { nota, aparelho: aparelho.current, avaliacoes: avaliacoesParaEnviar(refazendo ? refazendo.map((i) => notas[i]) : notas), ...(refazendo ? { refeitos: refazendo.length } : {}) }),
    onSuccess: (chegou) => chegou && Promise.all([...[['progresso'], ...CHAVES_DA_PRATICA].map((queryKey) => ({ queryKey })), DO_TREINO_DA_MUSICA].map((f) => cliente.invalidateQueries(f))),
  });

  const exercicios = aula.data?.exercicios;
  const total = exercicios?.length ?? 0;
  const parada = useParada(aulaNoMeio, etapa === -1 ? id : null, exercicios);
  const avaliou = useCallback((a: Avaliado) => {
    setNotas((v) => { const c = [...v]; c[etapa] = a; return c; });
  }, [etapa]);
  const aoAparelho = useCallback((a: string) => { aparelho.current = a; }, []);

  // Próxima aula da mesma trilha, para seguir sem voltar à Escola.
  const ids = trilhas.data?.itens.flatMap((t) => t.modulos.flatMap((m) => m.aulas.map((a) => a.id))) ?? [];
  const proxima = ids[ids.indexOf(id) + 1];
  const mesmaTrilha = proxima?.split('-')[0] === id.split('-')[0];

  const modulo = trilhas.data && moduloDaAula(trilhas.data.itens, id);
  const fechouModulo = modulo && progresso.data && faltaNoModulo(modulo, progresso.data.aulas, id).length === 0;

  const ferramenta = useMemo(() => aula.data && ferramentaDaAula(aula.data), [aula.data]);
  const media = mediaDasNotas(notas, total);
  const avancar = () => {
    const seguinte = etapaSeguinte(etapa, total, refazendo);
    setEtapa(seguinte);
    // Ao refazer, a nota da aula inteira já foi guardada.
    if (seguinte === total) void aulaNoMeio.apagar();
    else if (!refazendo) void aulaNoMeio.gravar({ de: id, etapa: seguinte, notas: notas.slice(0, seguinte) as Avaliado[], aparelho: aparelho.current });
    if (seguinte !== total || !token) return;
    const conhecidas = [jaFez?.melhorNota, melhorAqui.current].filter((n) => n !== undefined);
    setAntes(conhecidas.length ? Math.max(...conhecidas) : undefined);
    melhorAqui.current = Math.max(media, melhorAqui.current ?? 0);
    enviar.mutate(media);
  };
  const fracos = exerciciosFracos(notas, total);
  const refazer = (quais: number[] | null) => {
    enviar.reset();
    setRefazendo(quais);
    setNotas(quais ? notas.map((n, i) => (quais.includes(i) ? null : n)) : []);
    setEtapa(quais?.[0] ?? 0);
  };

  const continuar = ({ etapa: onde, notas: feitas, aparelho: por }: Parada) => {
    aparelho.current = por;
    setNotas(feitas);
    setEtapa(onde);
  };

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: aula.data?.titulo ?? tr('Aula'), headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {aula.isPending && <ActivityIndicator />}
      {aula.isError && <Cartao titulo={tr('Aula')}><Texto>{tr('Não consegui abrir esta aula. {0}', aula.error.message)}</Texto></Cartao>}
      {aula.data && (
        <>
          <BarraProgresso etapa={etapa} total={total} />
          <EtapasDaAula etapa={etapa} exercicios={aula.data.exercicios} />

          {/* Primeiro entender, um passo por vez; quem parou no meio de um exercício vai direto ao resumo. */}
          {etapa === -1 && aula.data.guia && entendeu !== id && !parada && <GuiaDaAula key={id} passos={aula.data.guia} aoTerminar={() => setEntendeu(id)} />}

          {etapa === -1 && (!aula.data.guia || entendeu === id || !!parada) && (
            <>
              <Cartao titulo={aula.data.titulo}>
                <Etiqueta tom="marca">{tr('{0} min · {1} exercício{2}', aula.data.minutos, total, total > 1 ? tr('s') : '')}</Etiqueta>
                {jaFez && <Texto suave>{jaFezEstaAula(jaFez)}</Texto>}
                {aula.data.teoria.map((p, i) => <Texto key={i}>{p}</Texto>)}
              </Cartao>
              {aula.data.guia && !parada && <Botao secundario titulo={tr('Rever a explicação')} onPress={() => setEntendeu(undefined)} />}
              <TicoDiz humor="sorrindo">{aula.data.dica}</TicoDiz>
              <OuvirTexto key={id} partes={[...aula.data.teoria, aula.data.dica]} />
              <NoInstrumento key={`desenho-${id}`} exercicios={aula.data.exercicios} />
              {parada && <Botao titulo={tr('Continuar do exercício {0}', parada.etapa + 1)} onPress={() => continuar(parada)} />}
              <Botao secundario={!!parada} titulo={parada ? tr('Começar do início') : tr('Bora praticar')} onPress={() => setEtapa(0)} />
              <AnotacaoDaAula aulaId={id} titulo={aula.data.titulo} />
              <PalavrasDaAula aulaId={id} />
              <ImprimirAula aula={aula.data} />
              <ConviteProfessor aulaId={id} />
              <AvisarErro aulaId={id} />
            </>
          )}

          {etapa >= 0 && etapa < total && (
            <CartaoExercicio comAjuda titulo={eTrecho(aula.data.exercicios[etapa]!) ? tr('Na música: {0}', (aula.data.exercicios[etapa] as { trecho: string }).trecho) : undefined} key={`${id}-${etapa}`} ex={aula.data.exercicios[etapa]!} etapa={etapa} total={total} ultimo={etapaSeguinte(etapa, total, refazendo) === total} avaliado={notas[etapa] ?? null}
              nome={nomeNaAula} aoAvaliar={avaliou} aoAparelho={aoAparelho} aoAvancar={avancar} />
          )}

          {etapa === total && (
            <>
              <Cartao destaque titulo={media >= NOTA_PARA_CONCLUIR ? tr('🏅 Conquista: {0}', aula.data.titulo) : tr('Resultado')}>
                <NumeroVivo valor={media} style={estilos.notaFinal} />
                <Festa quando={media >= NOTA_PARA_CONCLUIR} />
                <Texto claro>{media >= NOTA_PARA_CONCLUIR ? tr('Aula concluída.') : tr('{0} {1} a aula fica concluída.', media >= NOTA_PARA_CONCLUIR - 15 ? tr('Faltou pouco: com') : tr('Com'), NOTA_PARA_CONCLUIR)}</Texto>
                {comparaComMelhor(antes, media) && <Texto claro>{comparaComMelhor(antes, media)}</Texto>}
                {media >= NOTA_PARA_CONCLUIR && modulo && progresso.data && (
                  <Texto claro forte>{tr('{0}: {1} de {2} aulas', modulo.titulo, modulo.aulas.length - faltaNoModulo(modulo, progresso.data.aulas, id).length, modulo.aulas.length)}</Texto>
                )}
              </Cartao>
              <TicoDiz humor={media >= 90 ? 'animado' : media >= NOTA_PARA_CONCLUIR ? 'sorrindo' : 'desconfiado'}>
                {media >= 90 ? tr('Mandou bem. Já pode chamar o líder para ver.')
                  : media >= NOTA_PARA_CONCLUIR ? tr('Passou. Não foi perfeito, mas passou. Amanhã a gente lapida.')
                    : tr('Não passou ainda. Normal: ninguém aprende na primeira. Repete comigo.')}
              </TicoDiz>
              {enviar.isSuccess && <NotasEsperando><SeguirTreino depoisDe={id} jaNaTela={media >= NOTA_PARA_CONCLUIR && mesmaTrilha ? proxima : undefined} /></NotasEsperando>}
              {enviar.isSuccess && media >= NOTA_PARA_CONCLUIR && <FirmarAula treino={aula.data.treino} />}
              {enviar.data != null && media >= NOTA_PARA_CONCLUIR && fechouModulo && (
                <Cartao titulo={tr('Módulo completo: {0}', modulo.titulo)}>
                  <Texto suave>{tr('Quer ver se está tudo na mão? É um exercício de cada aula, em seguida.')}</Texto>
                  <Botao secundario titulo={tr('Fechar o módulo')} onPress={() => router.push(`/modulo/${modulo.id}`)} />
                </Cartao>
              )}
              {media >= NOTA_PARA_CONCLUIR && ferramenta && (
                <Cartao titulo={tr('Para tocar mais')}>
                  <Texto suave>{ferramenta.motivo}</Texto>
                  <Botao secundario titulo={ferramenta.titulo} onPress={() => router.push(ferramenta.rota)} />
                </Cartao>
              )}
              {!token && <Texto suave>{tr('Entre com seu e-mail para guardar a nota e seguir a trilha de onde parou.')}</Texto>}
              {enviar.isError && <><Aviso>{tr('Não consegui guardar a nota. {0}', enviar.error.message)}</Aviso><Botao secundario titulo={tr('Guardar de novo')} onPress={() => enviar.mutate(media)} /></>}
              {fracos.length > 0 && <Botao secundario={media >= NOTA_PARA_CONCLUIR} titulo={tituloDeRefazer(fracos)} onPress={() => refazer(fracos)} />}
              {media >= NOTA_PARA_CONCLUIR && proxima && mesmaTrilha
                ? <Botao titulo={tr('Próxima aula')} onPress={() => router.replace(`/aula/${proxima}`)} />
                : <Botao secundario={fracos.length > 0} titulo={tr('Fazer a aula de novo')} onPress={() => refazer(null)} />}
              <ConviteProfessor aulaId={id} />
              <AvisarErro aulaId={id} />
              <AnotacaoDaAula aulaId={id} titulo={aula.data.titulo} />
              <Botao secundario titulo={tr('Voltar para a Escola')} onPress={() => router.replace('/escola')} />
              {!token && <Botao variante="ambar" titulo={tr('Entrar com e-mail')} onPress={() => router.push('/entrar')} />}
            </>
          )}
        </>
      )}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  notaFinal: { fontFamily: fontes.tituloForte, fontSize: 64, color: cores.sobrePrimaria },
});
