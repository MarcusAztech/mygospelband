ALTER TABLE "usuarios" ADD COLUMN "agenda_versao" integer;--> statement-breakpoint

-- Escrito à mão: a agenda (.ics) é lida por aplicativos de calendário, sem login.
-- O link leva o id da pessoa e uma assinatura feita pela API com a versão abaixo;
-- trocar a versão invalida o link antigo; versão nula ou negativa = agenda desligada.
CREATE FUNCTION mgb_agenda_versao(p_usuario uuid) RETURNS TABLE (nome text, versao integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT nome, agenda_versao FROM usuarios WHERE id = p_usuario;
$$;
--> statement-breakpoint

-- Escalas da pessoa, de 30 dias atrás em diante, em todas as igrejas, sem as recusadas,
-- com a equipe de cada culto. Só responde se a agenda estiver ligada.
CREATE FUNCTION mgb_agenda_do_usuario(p_usuario uuid)
RETURNS TABLE (escala_id uuid, culto_id uuid, data timestamptz, local text, funcao text,
               confirmacao confirmacao_escala, igreja text, ministerio text, equipe text, alterado_em timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT e.id, c.id, c.data, c.local, e.funcao, e.confirmacao, i.nome, mi.nome,
         (SELECT string_agg(coalesce(u2.nome, e2.convidado_nome, 'Convidado') || ' (' || e2.funcao || ')', ', ' ORDER BY e2.criado_em)
            FROM escalas e2 LEFT JOIN membros m2 ON m2.id = e2.membro_id LEFT JOIN usuarios u2 ON u2.id = m2.usuario_id
           WHERE e2.culto_id = c.id AND e2.confirmacao <> 'recusado'),
         greatest(e.alterado_em, c.alterado_em)
    FROM usuarios u
    JOIN membros m ON m.usuario_id = u.id
    JOIN escalas e ON e.membro_id = m.id
    JOIN cultos c ON c.id = e.culto_id
    JOIN igrejas i ON i.id = e.igreja_id
    LEFT JOIN ministerios mi ON mi.id = c.ministerio_id
   WHERE u.id = p_usuario AND u.agenda_versao > 0
     AND e.confirmacao <> 'recusado'
     AND c.data > now() - interval '30 days'
   ORDER BY c.data;
$$;
