import { tr } from '@/lib/idioma';
import type { InstrumentoEnsino } from '@mgb/contratos';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { Pilulas } from '../pilulas';
import { useOndeVer } from './acorde-andando';
import { ferramentaDoInstrumento } from './acordes-da-musica';
import { PartesNaFerramenta } from './cartao-acordes-da-musica';
import { limitarBpm } from './ferramentas';
import { acordesOuvidos, enderecoDaOuvida } from './musica-ouvida';
import { levadaOuvida } from './levada-ouvida';
import { LevadasDaGravacao } from './levadas-da-gravacao';
import type { MusicaComBaixo } from './ritmo-do-baixo';
import { RitmosDoBaixo } from './ritmos-do-baixo';
import { escreverPares, trocasOuvidas } from './trocas-ouvidas';

const INSTRUMENTOS: { valor: InstrumentoEnsino; rotulo: string }[] = [
  { valor: 'violao', rotulo: tr('Violão') }, { valor: 'guitarra', rotulo: tr('Guitarra') }, { valor: 'baixo', rotulo: tr('Contrabaixo') },
  { valor: 'teclado', rotulo: tr('Teclado') }, { valor: 'bateria', rotulo: tr('Bateria') }, { valor: 'voz', rotulo: tr('Voz') },
];

/** Da gravação para o instrumento: a música inteira com a banda do app, ou cada parte na ferramenta de quem toca. Some quando não há acordes para tocar. */
export function TocarOQueOuvi({ musica }: { musica: MusicaComBaixo }) {
  const router = useRouter();
  const [daPessoa] = useOndeVer();
  const [escolhido, setEscolhido] = useState<InstrumentoEnsino | null>(null);
  const endereco = useMemo(() => enderecoDaOuvida(musica, musica.bateria ? musica.partes.map((_, i) => levadaOuvida({ ...musica, toques: musica.bateria! }, i)) : []), [musica]);
  const partes = useMemo(() => acordesOuvidos(musica), [musica]);
  const trocas = useMemo(() => trocasOuvidas(musica.compassos), [musica]);
  if (!endereco) return null;
  const instrumento = escolhido ?? (daPessoa === 'nome' ? 'violao' : daPessoa);
  const ferramenta = ferramentaDoInstrumento(instrumento);
  return (
    <Cartao titulo={tr('Tocar esta música')}>
      <Texto suave>{tr('O app monta uma banda simples com os acordes e as partes que ouviu, para você estudar. Se um acorde soar errado, dá para trocar lá.')}</Texto>
      <Pilulas valor={instrumento} aoEscolher={setEscolhido} opcoes={INSTRUMENTOS} />
      <Botao titulo={tr('A música inteira com a banda')} onPress={() => router.push({ pathname: instrumento === 'bateria' ? '/bateria-na-musica' : '/musica-em-partes', params: endereco })} />
      {instrumento === 'bateria' && <LevadasDaGravacao musica={musica} toques={musica.bateria ?? null} />}
      {instrumento === 'baixo' && <RitmosDoBaixo musica={musica} />}
      {ferramenta && (
        <>
          <Texto forte>{ferramenta.titulo}</Texto>
          <Texto suave>{ferramenta.explica}</Texto>
          <PartesNaFerramenta partes={partes} ferramenta={ferramenta} andamento={{ bpm: limitarBpm(Math.round(musica.bpm)), compasso: endereco.compasso }} />
        </>
      )}
      {(instrumento === 'violao' || instrumento === 'guitarra') && trocas.length > 0 && (
        <>
          <Texto forte>{tr('As trocas que ela mais pede')}</Texto>
          <Texto>{trocas.map((t) => `${t.de} ⇄ ${t.para}, ${t.vezes} ${t.vezes === 1 ? tr('vez') : tr('vezes')}`).join(' · ')}</Texto>
          <Botao secundario titulo={tr('Treinar um minuto de cada')} onPress={() => router.push({ pathname: '/trocas-acordes', params: { pares: escreverPares(trocas) } })} />
        </>
      )}
    </Cartao>
  );
}
