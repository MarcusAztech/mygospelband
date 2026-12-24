import { tr } from '@/lib/idioma';
import { type InstrumentoEnsino, proximaProva, type ResultadoProva } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { api } from '../api';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { Aviso } from '../musicas/campos-musica';
import { avaliacoesParaEnviar, notaQueVale, type Avaliado } from './confianca';
import { CartaoExercicio } from './passo';

const CORDAS: InstrumentoEnsino[] = ['violao', 'guitarra', 'baixo'];

const resultado = (nivel: 1 | 2, a: Avaliado): ResultadoProva => ({ nivel, nota: notaQueVale(a) ?? 0, avaliacao: avaliacoesParaEnviar([a])[0] });

/** Prova tocada do nivelamento: um ou dois exercícios, conforme a pessoa passa ou não no primeiro. */
export function ProvaTocada({ instrumento, sugerido, aoTerminar, aoDesistir }: {
  instrumento: InstrumentoEnsino; sugerido: number; aoTerminar: (feitas: ResultadoProva[]) => void; aoDesistir: () => void;
}) {
  const prova = useQuery({ queryKey: ['prova-nivelamento', instrumento], queryFn: () => api.provaNivelamento(instrumento) });
  const [feitas, setFeitas] = useState<ResultadoProva[]>([]);
  const [avaliado, setAvaliado] = useState<Avaliado | null>(null);

  const nivel = proximaProva(sugerido, feitas);
  const atual = prova.data?.provas.find((p) => p.nivel === nivel);
  const comEsta = nivel && avaliado ? [...feitas, resultado(nivel, avaliado)] : feitas;
  const temOutra = proximaProva(sugerido, comEsta) !== null;
  const avancar = () => {
    if (!temOutra) { aoTerminar(comEsta); return; }
    setFeitas(comEsta);
    setAvaliado(null);
  };

  if (prova.isError) {
    return (
      <>
        <Aviso>{tr('Não consegui abrir a prova. {0}', prova.error.message)}</Aviso>
        <Botao titulo={tr('Tentar de novo')} onPress={() => prova.refetch()} />
        <Botao secundario titulo={tr('Ficar com o nível das respostas')} onPress={aoDesistir} />
      </>
    );
  }
  if (!atual) return <ActivityIndicator />;
  return (
    <>
      {feitas.length === 0 && CORDAS.includes(instrumento) && (
        <Cartao><Texto>{tr('Afine o instrumento antes. Desafinado, o app ouve outra nota.')}</Texto></Cartao>
      )}
      <CartaoExercicio key={atual.nivel} ex={atual.exercicio} etapa={feitas.length} total={feitas.length + (temOutra ? 2 : 1)}
        avaliado={avaliado} aoAvaliar={setAvaliado} aoAvancar={avancar} />
      <Botao secundario titulo={tr('Ficar com o nível das respostas')} onPress={aoDesistir} />
    </>
  );
}
