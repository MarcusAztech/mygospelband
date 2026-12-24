import { tr } from '@/lib/idioma';
import { useEffect, useRef } from 'react';
import { Cartao, Etiqueta, Texto } from './componentes';

/** Na volta do Stripe, confere uma vez na hora em vez de esperar o aviso dele. */
export function useVoltaDoPagamento(voltou: boolean, conferir: () => void) {
  const conferiu = useRef(false);
  useEffect(() => {
    if (!voltou || conferiu.current) return;
    conferiu.current = true;
    conferir();
  }, [voltou, conferir]);
}

export function ModoDeTeste() {
  return (
    <Cartao>
      <Etiqueta tom="ambar">{tr('Modo de teste')}</Etiqueta>
      <Texto>{tr('Pode assinar à vontade: nenhum valor é cobrado. Use o cartão 4242 4242 4242 4242, qualquer validade futura e qualquer código. Não use um cartão de verdade.')}</Texto>
    </Cartao>
  );
}
