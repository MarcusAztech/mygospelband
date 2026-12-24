import { tr } from '@/lib/idioma';
import type { Musica } from '@mgb/contratos';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../api';
import { Botao, Campo } from '../campos';
import { Cartao, Texto } from '../componentes';
import { Acao, Aviso } from './campos-musica';

/** Quem pediu esta música e o botão para pedir também. A liderança vê a lista ao montar o repertório. */
export function SugestaoDaMusica({ musica: m, token, igrejaId, lider }: { musica: Musica; token: string; igrejaId: string; lider: boolean }) {
  const cliente = useQueryClient();
  const [aberto, setAberto] = useState(false);
  const [recado, setRecado] = useState('');
  const guardar = (nova: Musica) => {
    cliente.setQueryData(['musica', igrejaId, m.id], nova);
    void cliente.invalidateQueries({ queryKey: ['musicas-igreja', igrejaId] });
    setAberto(false);
    setRecado('');
  };
  const sugerir = useMutation({ mutationFn: () => api.sugerirMusica(token, igrejaId, m.id, recado.trim()), onSuccess: guardar });
  const tirar = useMutation({ mutationFn: (todas: boolean) => api.tirarSugestao(token, igrejaId, m.id, todas), onSuccess: guardar });
  const s = m.sugestao;
  const erro = sugerir.error ?? tirar.error;
  // Já marcada para um culto: não há o que pedir.
  if (!s && m.uso?.proximaVez) return null;

  return (
    <Cartao titulo={s ? tr('Sugerida para o repertório') : undefined}>
      {s?.por.map((p, n) => <Texto key={n}>{p.recado ? `${p.nome}: ${p.recado}` : p.nome}</Texto>)}
      {!s?.minha && !aberto && <Acao titulo={s ? tr('Quero tocar também') : tr('Sugerir para o repertório')} aoTocar={() => setAberto(true)} />}
      {!s?.minha && aberto && (
        <>
          <Campo value={recado} onChangeText={setRecado} maxLength={200} placeholder={tr('Recado, se quiser: para a ceia, para os jovens…')} accessibilityLabel={tr('Recado da sugestão')} />
          <Botao titulo={tr('Enviar sugestão')} onPress={() => sugerir.mutate()} carregando={sugerir.isPending} />
          <Acao titulo={tr('Cancelar')} aoTocar={() => setAberto(false)} />
        </>
      )}
      {s?.minha && <Acao titulo={tr('Tirar a minha sugestão')} aoTocar={() => tirar.mutate(false)} />}
      {s && lider && <Acao alerta titulo={tr('Dispensar as sugestões')} aoTocar={() => tirar.mutate(true)} />}
      {erro && <Aviso>{erro.message}</Aviso>}
    </Cartao>
  );
}
