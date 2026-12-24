import { tr } from '@/lib/idioma';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Linking, Platform, Share } from 'react-native';
import { api, API_URL } from './api';
import { linkDoConvite, mensagemDoConvite } from './convite';
import { Botao, Campo } from './campos';
import { CodigoQr } from './codigo-qr';
import { Cartao, Texto } from './componentes';

/** Para quem ainda não está em nenhuma igreja: entrar com convite ou criar a própria. */
export function SemIgreja({ token }: { token: string }) {
  const cliente = useQueryClient();
  const [codigo, setCodigo] = useState('');
  const [nome, setNome] = useState('');
  const atualizar = () => cliente.invalidateQueries({ queryKey: ['eu'] });

  const aceitar = useMutation({ mutationFn: () => api.aceitarConvite(token, codigo.trim()), onSuccess: atualizar });
  const criar = useMutation({ mutationFn: () => api.criarIgreja(token, nome.trim()), onSuccess: atualizar });

  return (
    <>
      <Cartao titulo={tr('Tenho um convite')}>
        <Texto suave>{tr('O líder do ministério manda o código no grupo.')}</Texto>
        <Campo value={codigo} onChangeText={(t) => setCodigo(t.toUpperCase())} placeholder={tr('Código do convite')}
          autoCapitalize="characters" autoCorrect={false} />
        {aceitar.isError && <Texto>{aceitar.error.message}</Texto>}
        <Botao titulo={tr('Entrar na igreja')} onPress={() => aceitar.mutate()} carregando={aceitar.isPending}
          desabilitado={codigo.trim().length < 4} />
      </Cartao>
      <Cartao titulo={tr('Sou líder e quero cadastrar minha igreja')}>
        <Campo value={nome} onChangeText={setNome} placeholder={tr('Nome da igreja')} />
        {criar.isError && <Texto>{criar.error.message}</Texto>}
        <Botao secundario titulo={tr('Criar igreja')} onPress={() => criar.mutate()} carregando={criar.isPending}
          desabilitado={nome.trim().length < 3} />
      </Cartao>
    </>
  );
}

/** Para a liderança: gera o convite e manda o link no grupo (WhatsApp ou o compartilhar do celular). */
export function Convidar({ token, igrejaId, igrejaNome }: { token: string; igrejaId: string; igrejaNome: string }) {
  const [copiado, setCopiado] = useState(false);
  const [verQr, setVerQr] = useState(false);
  const convite = useMutation({ mutationFn: () => api.criarConvite(token, igrejaId) });
  const base = API_URL || (typeof window !== 'undefined' ? window.location.origin : '');
  const link = convite.data ? linkDoConvite(base, convite.data.codigo) : null;
  const mensagem = convite.data && link ? mensagemDoConvite(igrejaNome, convite.data.codigo, link, convite.data.expiraEm) : null;

  const copiar = async () => {
    if (!link) return;
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(link).catch(() => undefined);
      setCopiado(true);
    } else {
      await Share.share({ message: mensagem ?? link }).catch(() => undefined);
    }
  };

  return (
    <Cartao titulo={tr('Convidar músicos')}>
      <Texto suave>{tr('O convite vale por 7 dias e serve para todo o grupo. Quem tocar no link entra direto na igreja.')}</Texto>
      {convite.isError && <Texto>{convite.error.message}</Texto>}
      {!convite.data ? (
        <Botao titulo={tr('Gerar convite')} onPress={() => convite.mutate()} carregando={convite.isPending} />
      ) : (
        <>
          <Texto>{tr('Código: {0}', convite.data.codigo)}</Texto>
          <Texto suave>{link}</Texto>
          <Botao titulo={tr('Mandar no grupo do WhatsApp')}
            onPress={() => void Linking.openURL(`https://wa.me/?text=${encodeURIComponent(mensagem!)}`)} />
          <Botao secundario titulo={copiado ? tr('Link copiado ✓') : Platform.OS === 'web' ? tr('Copiar o link') : tr('Compartilhar')}
            onPress={() => void copiar()} />
          <Botao secundario titulo={verQr ? tr('Esconder o QR code') : tr('Mostrar QR code para a câmera')} onPress={() => setVerQr((v) => !v)} />
          {verQr && link && (
            <>
              <CodigoQr texto={link} rotulo={tr('QR code do convite para a {0}', igrejaNome)} />
              <Texto suave>{tr('Mostre na tela do celular ou no telão do ensaio. Quem apontar a câmera abre o convite.')}</Texto>
            </>
          )}
        </>
      )}
    </Cartao>
  );
}

/** O próprio membro sai da igreja (com confirmação). A API não deixa a igreja ficar sem liderança. */
export function SairDaIgreja({ token, usuarioId, igrejas }: {
  token: string; usuarioId: string; igrejas: { id: string; nome: string }[];
}) {
  const cliente = useQueryClient();
  const [qual, setQual] = useState<string | null>(null);
  const sair = useMutation({
    mutationFn: async (igrejaId: string) => {
      const eu = (await api.membros(token, igrejaId)).itens.find((m) => m.usuarioId === usuarioId);
      if (!eu) throw new Error(tr('Você já não está nessa igreja.'));
      await api.removerMembro(token, igrejaId, eu.id);
    },
    onSuccess: async () => { setQual(null); await cliente.invalidateQueries({ queryKey: ['eu'] }); },
  });
  const escolhida = igrejas.find((i) => i.id === qual);
  if (!escolhida) {
    return (
      <>
        {igrejas.map((i) => (
          <Botao key={i.id} secundario titulo={igrejas.length > 1 ? tr('Sair da {0}', i.nome) : tr('Sair da igreja')}
            onPress={() => { sair.reset(); setQual(i.id); }} />
        ))}
      </>
    );
  }
  return (
    <Cartao titulo={tr('Sair da {0}?', escolhida.nome)}>
      <Texto>{tr('Você sai das escalas de lá e deixa de ver o ministério. Para voltar, precisa de um convite novo.')}</Texto>
      {sair.isError && <Texto>{sair.error.message}</Texto>}
      <Botao variante="ambar" titulo={tr('Sim, sair')} onPress={() => sair.mutate(escolhida.id)} carregando={sair.isPending} />
      <Botao secundario titulo={tr('Não')} onPress={() => setQual(null)} />
    </Cartao>
  );
}
