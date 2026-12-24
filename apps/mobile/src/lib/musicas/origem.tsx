import { tr } from '@/lib/idioma';
import type { OrigemLetra } from '@mgb/contratos';
import { Campo } from '../campos';
import { Pilulas } from '../pilulas';
import { Rotulo } from './campos-musica';
import { Declaracao } from './comunidade';

const ORIGENS: { valor: OrigemLetra; rotulo: string; pergunta: string; exemplo: string }[] = [
  { valor: 'composicao_propria', rotulo: tr('Composição nossa'), pergunta: tr('Quem compôs'), exemplo: tr('Nome de quem compôs') },
  { valor: 'dominio_publico', rotulo: tr('Domínio público'), pergunta: tr('De onde veio'), exemplo: tr('Hinário, autor e ano') },
  { valor: 'autorizada', rotulo: tr('Autor ou editora liberou'), pergunta: tr('Quem autorizou'), exemplo: tr('Nome e como autorizou') },
  { valor: 'licenca', rotulo: tr('Licença da igreja'), pergunta: tr('Qual licença'), exemplo: tr('Nome e número da licença') },
];

export interface Origem { origem: OrigemLetra | null; detalhe: string; declaro: boolean }
export const origemPronta = (o: Origem): o is Origem & { origem: OrigemLetra } => !!o.origem && o.detalhe.trim().length >= 3 && o.declaro;
export const textoDaOrigem = (origem: OrigemLetra, detalhe: string) => `${ORIGENS.find((o) => o.valor === origem)!.rotulo}: ${detalhe}`;

/** Por que a igreja pode usar esta letra ou partitura. `oque` completa as frases: "esta letra". */
export function CamposOrigem({ valor, aoMudar, oque }: { valor: Origem; aoMudar: (o: Origem) => void; oque: string }) {
  const o = ORIGENS.find((x) => x.valor === valor.origem);
  return (
    <>
      <Rotulo>{tr('Por que a igreja pode usar {0}?', oque)}</Rotulo>
      <Pilulas opcoes={ORIGENS} valor={valor.origem} aoEscolher={(origem) => aoMudar({ ...valor, origem })} />
      {o && (
        <>
          <Rotulo>{o.pergunta}</Rotulo>
          <Campo accessibilityLabel={o.pergunta} value={valor.detalhe} onChangeText={(detalhe) => aoMudar({ ...valor, detalhe })} placeholder={o.exemplo} maxLength={300} />
        </>
      )}
      <Declaracao valor={valor.declaro} aoMudar={(declaro) => aoMudar({ ...valor, declaro })}>{tr('Declaro que a igreja pode usar {0} e que as informações são verdadeiras.', oque)}</Declaracao>
    </>
  );
}
