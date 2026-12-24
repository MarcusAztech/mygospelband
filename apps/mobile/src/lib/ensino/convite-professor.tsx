import { tr } from '@/lib/idioma';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Texto } from '@/lib/componentes';
import { useSessao } from '@/lib/sessao';

export function useProfessor() {
  const { token } = useSessao();
  return useQuery({ queryKey: ['professor', token], queryFn: () => api.professor(token!), enabled: !!token });
}

/** Leva ao professor de IA. Some quando o servidor não tem o professor ligado. */
export function ConviteProfessor({ aulaId }: { aulaId?: string }) {
  const router = useRouter();
  const professor = useProfessor();
  if (!professor.data?.ligado) return null;
  const abrir = () => router.push(aulaId ? `/professor?aulaId=${aulaId}` : '/professor');
  if (aulaId) return <Botao secundario titulo={tr('Perguntar ao professor de IA')} onPress={abrir} />;
  return (
    <Cartao titulo={tr('Professor de IA')}>
      <Texto>{tr('Ficou com dúvida de música? Escreva e receba uma explicação curta, com algo para praticar.')}</Texto>
      <Botao secundario titulo={tr('Fazer uma pergunta')} onPress={abrir} />
    </Cartao>
  );
}
