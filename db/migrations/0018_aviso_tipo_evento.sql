-- Escrito à mão: avisos por e-mail e agenda passam a saber se é culto, ensaio ou evento (e o nome).
-- Mudar as colunas de saída exige apagar e recriar as funções.
DROP FUNCTION mgb_agenda_do_usuario(uuid);
--> statement-breakpoint
CREATE FUNCTION mgb_agenda_do_usuario(p_usuario uuid)
RETURNS TABLE (escala_id uuid, culto_id uuid, data timestamptz, local text, funcao text,
               confirmacao confirmacao_escala, igreja text, ministerio text, equipe text, alterado_em timestamptz,
               tipo_evento tipo_evento, titulo text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT e.id, c.id, c.data, c.local, e.funcao, e.confirmacao, i.nome, mi.nome,
         (SELECT string_agg(coalesce(u2.nome, e2.convidado_nome, 'Convidado') || ' (' || e2.funcao || ')', ', ' ORDER BY e2.criado_em)
            FROM escalas e2 LEFT JOIN membros m2 ON m2.id = e2.membro_id LEFT JOIN usuarios u2 ON u2.id = m2.usuario_id
           WHERE e2.culto_id = c.id AND e2.confirmacao <> 'recusado'),
         greatest(e.alterado_em, c.alterado_em), c.tipo, c.titulo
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
--> statement-breakpoint
DROP FUNCTION mgb_avisos_reservar(integer);
--> statement-breakpoint
CREATE FUNCTION mgb_avisos_reservar(p_limite integer)
RETURNS TABLE (aviso_id uuid, tipo tipo_aviso, escala_id uuid, usuario_id uuid, email text, nome text,
               igreja text, ministerio text, culto_id uuid, data timestamptz, local text, funcao text, quem text,
               tipo_evento tipo_evento, titulo text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
DECLARE
  v_ids uuid[];
BEGIN
  WITH candidatos AS (
    SELECT e.id AS escala, e.igreja_id, 'escalado'::tipo_aviso AS tipo
      FROM escalas e JOIN cultos c ON c.id = e.culto_id
      JOIN membros m ON m.id = e.membro_id JOIN usuarios u ON u.id = m.usuario_id
     WHERE e.confirmacao = 'pendente' AND c.data > now() AND u.avisos_email
       AND e.criado_em < now() - interval '2 minutes' AND e.criado_em > now() - interval '2 days'
       AND NOT EXISTS (SELECT 1 FROM avisos a WHERE a.escala_id = e.id AND a.tipo = 'escalado')
    UNION ALL
    SELECT e.id, e.igreja_id, 'lembrete'::tipo_aviso
      FROM escalas e JOIN cultos c ON c.id = e.culto_id
      JOIN membros m ON m.id = e.membro_id JOIN usuarios u ON u.id = m.usuario_id
     WHERE e.confirmacao <> 'recusado' AND u.avisos_email
       AND c.data > now() AND c.data <= now() + interval '24 hours'
       AND e.criado_em < c.data - interval '24 hours'
       AND NOT EXISTS (SELECT 1 FROM avisos a WHERE a.escala_id = e.id AND a.tipo = 'lembrete')
    UNION ALL
    SELECT e.id, e.igreja_id, 'recusou'::tipo_aviso
      FROM escalas e JOIN cultos c ON c.id = e.culto_id
      JOIN membros m ON m.id = e.membro_id
      JOIN usuarios l ON l.id = mgb_lider_do_culto(c.id)
     WHERE e.confirmacao = 'recusado' AND c.data > now() AND l.avisos_email AND l.id <> m.usuario_id
       AND e.alterado_em < now() - interval '2 minutes' AND e.alterado_em > now() - interval '2 days'
       AND NOT EXISTS (SELECT 1 FROM avisos a WHERE a.escala_id = e.id AND a.tipo = 'recusou')
  ), novos AS (
    INSERT INTO avisos (igreja_id, escala_id, tipo)
    SELECT igreja_id, escala, tipo FROM candidatos LIMIT p_limite
    ON CONFLICT ON CONSTRAINT avisos_escala_tipo DO NOTHING
    RETURNING id
  ), de_novo AS (
    UPDATE avisos a SET estado = 'enviando', tentativas = a.tentativas + 1, erro = NULL
     WHERE a.id IN (
       SELECT id FROM avisos
        WHERE (estado = 'falhou' AND tentativas < 3 AND alterado_em < now() - interval '10 minutes')
           OR (estado = 'enviando' AND alterado_em < now() - interval '15 minutes')
        LIMIT p_limite FOR UPDATE SKIP LOCKED)
    RETURNING a.id
  )
  SELECT array_agg(id) INTO v_ids FROM (SELECT id FROM novos UNION ALL SELECT id FROM de_novo) t;

  RETURN QUERY
  SELECT a.id, a.tipo, e.id, d.id, d.email, d.nome, i.nome, mi.nome, c.id, c.data, c.local, e.funcao, u.nome, c.tipo, c.titulo
    FROM avisos a
    JOIN escalas e ON e.id = a.escala_id JOIN cultos c ON c.id = e.culto_id
    JOIN igrejas i ON i.id = a.igreja_id
    JOIN membros m ON m.id = e.membro_id JOIN usuarios u ON u.id = m.usuario_id
    JOIN usuarios d ON d.id = CASE WHEN a.tipo = 'recusou' THEN mgb_lider_do_culto(c.id) ELSE u.id END
    LEFT JOIN ministerios mi ON mi.id = c.ministerio_id
   WHERE a.id = ANY (coalesce(v_ids, '{}'));
END;
$$;
