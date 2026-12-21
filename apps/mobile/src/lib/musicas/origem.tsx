import type { OrigemLetra } from '@mgb/contratos';
import { Campo } from '../campos';
import { Pilulas } from '../pilulas';
import { Rotulo } from './campos-musica';
import { Declaracao } from './comunidade';

const ORIGENS: { valor: OrigemLetra; rotulo: string; pergunta: string; exemplo: string }[] = [
  { valor: 'composicao_propria', rotulo: 'Composição nossa', pergunta: 'Quem compôs', exemplo: 'Nome de quem compôs' },
  { valor: 'dominio_publico', rotulo: 'Domínio público', pergunta: 'De onde veio', exemplo: 'Hinário, autor e ano' },
  { valor: 'autorizada', rotulo: 'Autor ou editora liberou', pergunta: 'Quem autorizou', exemplo: 'Nome e como autorizou' },
  { valor: 'licenca', rotulo: 'Licença da igreja', pergunta: 'Qual licença', exemplo: 'Nome e número da licença' },
];

export interface Origem { origem: OrigemLetra | null; detalhe: string; declaro: boolean }
export const origemPronta = (o: Origem): o is Origem & { origem: OrigemLetra } => !!o.origem && o.detalhe.trim().length >= 3 && o.declaro;
export const textoDaOrigem = (origem: OrigemLetra, detalhe: string) => `${ORIGENS.find((o) => o.valor === origem)!.rotulo}: ${detalhe}`;

/** Por que a igreja pode usar esta letra ou partitura. `oque` completa as frases: "esta letra". */
export function CamposOrigem({ valor, aoMudar, oque }: { valor: Origem; aoMudar: (o: Origem) => void; oque: string }) {
  const o = ORIGENS.find((x) => x.valor === valor.origem);
  return (
    <>
      <Rotulo>{`Por que a igreja pode usar ${oque}?`}</Rotulo>
      <Pilulas opcoes={ORIGENS} valor={valor.origem} aoEscolher={(origem) => aoMudar({ ...valor, origem })} />
      {o && (
        <>
          <Rotulo>{o.pergunta}</Rotulo>
          <Campo accessibilityLabel={o.pergunta} value={valor.detalhe} onChangeText={(detalhe) => aoMudar({ ...valor, detalhe })} placeholder={o.exemplo} maxLength={300} />
        </>
      )}
      <Declaracao valor={valor.declaro} aoMudar={(declaro) => aoMudar({ ...valor, declaro })}>{`Declaro que a igreja pode usar ${oque} e que as informações são verdadeiras.`}</Declaracao>
    </>
  );
}
