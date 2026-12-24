import { tr } from '@/lib/idioma';
import type { PedirRetirada } from '@mgb/contratos';
import { useMutation } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { api } from '@/lib/api';
import { Botao, Campo } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { Aviso, Rotulo } from '@/lib/musicas/campos-musica';
import { Declaracao } from '@/lib/musicas/comunidade';
import { Pilulas } from '@/lib/pilulas';
import { BotaoVoltar } from '@/lib/voltar';

const VINCULOS: { valor: PedirRetirada['vinculo']; rotulo: string }[] = [
  { valor: 'titular', rotulo: tr('Sou o autor ou dono do direito') }, { valor: 'representante', rotulo: tr('Represento o autor ou a editora') },
];

/** Pedido de retirada, aberto a qualquer pessoa: quem tem o direito não precisa criar conta. */
export default function Direitos() {
  const [r, setR] = useState({ nome: '', email: '', obra: '', autores: '', descricao: '' });
  const [vinculo, setVinculo] = useState<PedirRetirada['vinculo'] | null>(null);
  const [declaro, setDeclaro] = useState(false);
  const enviar = useMutation({ mutationFn: () => api.pedirRetirada({ ...r, email: r.email.trim(), vinculo: vinculo!, declaro: true }) });
  const campo = (chave: keyof typeof r, rotulo: string, extra: object = {}) => (
    <>
      <Rotulo>{rotulo}</Rotulo>
      <Campo accessibilityLabel={rotulo} value={r[chave]} onChangeText={(t) => setR((v) => ({ ...v, [chave]: t }))} {...extra} />
    </>
  );
  const pronto = vinculo && declaro && r.nome.trim().length >= 3 && /\S@\S+\.\S/.test(r.email) && r.obra.trim().length >= 2
    && r.autores.trim().length >= 2 && r.descricao.trim().length >= 10;
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Direitos autorais'), headerLeft: () => <BotaoVoltar para="/perfil" /> }} />
      {enviar.isSuccess ? (
        <Cartao titulo={tr('Pedido recebido')}><Texto>{tr('Vamos conferir e responder para {0}.', r.email.trim())}</Texto></Cartao>
      ) : (
        <Cartao titulo={tr('Pedir a retirada de letra ou partitura')}>
          <Texto suave>{tr('As igrejas guardam letras e partituras só para uso delas e declaram de onde vieram. Se uma obra sua está aqui sem autorização, peça a retirada.')}</Texto>
          <Pilulas opcoes={VINCULOS} valor={vinculo} aoEscolher={setVinculo} />
          {campo('nome', tr('Seu nome'), { maxLength: 160, autoComplete: 'name' })}
          {campo('email', tr('E-mail para resposta'), { maxLength: 200, inputMode: 'email', autoCapitalize: 'none', autoComplete: 'email' })}
          {campo('obra', tr('Título da música'), { maxLength: 160 })}
          {campo('autores', tr('Autores da obra'), { maxLength: 300 })}
          {campo('descricao', tr('O que aconteceu e como conferir o seu direito'), { maxLength: 2000, multiline: true })}
          <Declaracao valor={declaro} aoMudar={setDeclaro}>{tr('Declaro que as informações são verdadeiras.')}</Declaracao>
          {enviar.isError && <Aviso>{enviar.error.message}</Aviso>}
          <Botao titulo={tr('Enviar pedido')} onPress={() => enviar.mutate()} carregando={enviar.isPending} desabilitado={!pronto} />
        </Cartao>
      )}
    </Tela>
  );
}
