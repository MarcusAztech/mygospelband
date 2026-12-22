import type { Exercicio } from '@mgb/contratos';
import { useState } from 'react';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { Pilulas } from '../pilulas';
import { partesParaRepetir, VELOCIDADES, type Velocidade } from './trecho';

export interface Repeticao { parte: string; velocidade: Velocidade }

const rotulo = (v: Velocidade) => (v === 100 ? 'Normal' : `${v}%`);

/** Escolhe a parte e a velocidade. Já vem com a parte que mais pediu atenção nas últimas passadas. */
export function RepetirParte({ musica, parteFraca, aoComecar }: {
  musica: Exercicio; parteFraca: string | null; aoComecar: (r: Repeticao) => void;
}) {
  const partes = musica.tipo === 'musica' || musica.tipo === 'musica-canto' ? partesParaRepetir(musica) : [];
  const [escolhida, setEscolhida] = useState<string | null>(null);
  const [velocidade, setVelocidade] = useState<Velocidade>(80);
  const fraca = parteFraca && partes.includes(parteFraca) ? parteFraca : null;
  const parte = escolhida ?? fraca ?? partes[0];
  if (!parte) return null;
  return (
    <Cartao titulo="Repetir só uma parte">
      {fraca && <Texto>{`${fraca} foi a parte que mais pediu atenção nas últimas passadas.`}</Texto>}
      <Pilulas valor={parte} aoEscolher={setEscolhida} opcoes={partes.map((p) => ({ valor: p, rotulo: p }))} />
      <Texto forte>Velocidade</Texto>
      <Pilulas valor={String(velocidade)} aoEscolher={(v) => setVelocidade(Number(v) as Velocidade)}
        opcoes={VELOCIDADES.map((v) => ({ valor: String(v), rotulo: rotulo(v) }))} />
      <Botao secundario titulo={`Repetir ${parte}`} onPress={() => aoComecar({ parte, velocidade })} />
    </Cartao>
  );
}

/** Botão do próximo passo depois de repetir. */
export const tituloProxima = (atual: Velocidade, proxima: Velocidade) =>
  proxima === atual ? 'Repetir mais uma vez' : proxima > atual ? `Subir a velocidade (${rotulo(proxima)})` : `Repetir mais devagar (${rotulo(proxima)})`;
