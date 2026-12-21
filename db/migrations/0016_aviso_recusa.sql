ALTER TYPE "public"."tipo_aviso" ADD VALUE 'recusou';--> statement-breakpoint

-- Quem recebe o aviso "recusou": o líder do ministério do culto ou, sem ele, a primeira liderança da igreja.
CREATE FUNCTION mgb_lider_do_culto(p_culto uuid) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT coalesce(
    (SELECT mi.lider_id FROM cultos c JOIN ministerios mi ON mi.id = c.ministerio_id
      JOIN membros m ON m.usuario_id = mi.lider_id AND m.igreja_id = c.igreja_id
     WHERE c.id = p_culto),
    (SELECT m.usuario_id FROM cultos c JOIN membros m ON m.igreja_id = c.igreja_id
     WHERE c.id = p_culto AND m.papel IN ('lider', 'admin') ORDER BY m.criado_em, m.id LIMIT 1));
$$;
--> statement-breakpoint

-- Mesma regra da 0012, mais o aviso "recusou": alguém recusou há mais de 2 minutos (dá tempo de voltar atrás)
-- e há menos de 2 dias, culto no futuro; vai para a liderança (com avisos ligados e que não seja a própria pessoa).
-- A resposta ganha "quem" (a pessoa da escala); email/nome passam a ser de quem recebe.
DROP FUNCTION mgb_avisos_reservar(integer);
--> statement-breakpoint
CREATE FUNCTION mgb_avisos_reservar(p_limite integer)
RETURNS TABLE (aviso_id uuid, tipo tipo_aviso, escala_id uuid, usuario_id uuid, email text, nome text,
               igreja text, ministerio text, culto_id uuid, data timestamptz, local text, funcao text, quem text)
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
  SELECT a.id, a.tipo, e.id, d.id, d.email, d.nome, i.nome, mi.nome, c.id, c.data, c.local, e.funcao, u.nome
    FROM avisos a
    JOIN escalas e ON e.id = a.escala_id JOIN cultos c ON c.id = e.culto_id
    JOIN igrejas i ON i.id = a.igreja_id
    JOIN membros m ON m.id = e.membro_id JOIN usuarios u ON u.id = m.usuario_id
    JOIN usuarios d ON d.id = CASE WHEN a.tipo = 'recusou' THEN mgb_lider_do_culto(c.id) ELSE u.id END
    LEFT JOIN ministerios mi ON mi.id = c.ministerio_id
   WHERE a.id = ANY (coalesce(v_ids, '{}'));
END;
$$;
