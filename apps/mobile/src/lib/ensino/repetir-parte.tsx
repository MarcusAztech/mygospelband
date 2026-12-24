import { tr } from '@/lib/idioma';
import type { Exercicio } from '@mgb/contratos';
import { useState } from 'react';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { Pilulas } from '../pilulas';
import { partesParaRepetir, VELOCIDADES, type Velocidade } from './trecho';

export interface Repeticao { parte: string; velocidade: Velocidade }

const rotulo = (v: Velocidade) => (v === 100 ? tr('Normal') : `${v}%`);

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
    <Cartao titulo={tr('Repetir só uma parte')}>
      {fraca && <Texto>{tr('{0} foi a parte que mais pediu atenção nas últimas passadas.', fraca)}</Texto>}
      <Pilulas valor={parte} aoEscolher={setEscolhida} opcoes={partes.map((p) => ({ valor: p, rotulo: p }))} />
      <Texto forte>{tr('Velocidade')}</Texto>
      <Pilulas valor={String(velocidade)} aoEscolher={(v) => setVelocidade(Number(v) as Velocidade)}
        opcoes={VELOCIDADES.map((v) => ({ valor: String(v), rotulo: rotulo(v) }))} />
      <Botao secundario titulo={tr('Repetir {0}', parte)} onPress={() => aoComecar({ parte, velocidade })} />
    </Cartao>
  );
}

/** Botão do próximo passo depois de repetir. */
export const tituloProxima = (atual: Velocidade, proxima: Velocidade) =>
  proxima === atual ? tr('Repetir mais uma vez') : proxima > atual ? tr('Subir a velocidade ({0})', rotulo(proxima)) : tr('Repetir mais devagar ({0})', rotulo(proxima));
