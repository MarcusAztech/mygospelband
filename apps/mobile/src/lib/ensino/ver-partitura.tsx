import { tr } from '@/lib/idioma';
import { useState } from 'react';
import { View } from 'react-native';
import { Pilulas } from '../pilulas';
import { claveDe, linhasDaPauta, notaEscrita } from './partitura';
import { PautaDeNotas, type SituacaoDaNota } from './partitura-notas';

const CHAVE = 'mgb.partitura';
const lerEscolha = () => { try { return window.localStorage.getItem(CHAVE) === 'sim'; } catch { return false; } };

/** A mesma sequência escrita na pauta, para quem quer ler enquanto toca. `vez` é a nota da vez no exercício. */
export function VerPartitura({ notas, vez }: { notas: number[]; vez?: number }) {
  const [ver, setVer] = useState(lerEscolha);
  const escolher = (v: 'teclado' | 'partitura') => {
    setVer(v === 'partitura');
    try { window.localStorage.setItem(CHAVE, v === 'partitura' ? 'sim' : 'nao'); } catch { /* sem onde guardar: vale só agora */ }
  };
  const clave = claveDe(notas);
  const situacao = (i: number): SituacaoDaNota => (i < vez! ? 'certa' : i === vez ? 'vez' : 'espera');
  return (
    <View style={{ gap: 8 }}>
      <Pilulas valor={ver ? 'partitura' : 'teclado'} aoEscolher={escolher} opcoes={[{ valor: 'teclado', rotulo: tr('Só o teclado') }, { valor: 'partitura', rotulo: tr('Com partitura') }]} />
      {ver && linhasDaPauta(notas.map((n, i) => ({ n, i }))).map((linha, l) => (
        <PautaDeNotas key={l} clave={clave} notas={linha.map((x) => notaEscrita(x.n))} situacoes={vez === undefined ? undefined : linha.map((x) => situacao(x.i))} />
      ))}
    </View>
  );
}
