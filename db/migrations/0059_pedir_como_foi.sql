ALTER TABLE "escalas" ADD COLUMN "retorno_pedido_em" timestamp with time zone;
--> statement-breakpoint
-- Escrito à mão: de 2 a 8 horas depois do começo do encontro, escolhe quem tocou, tem o celular ligado nos avisos
-- e ainda não contou como foi; marca todas as linhas dessa pessoa naquele encontro para pedir uma vez só.
CREATE FUNCTION mgb_retornos_pedir(p_limite integer)
RETURNS TABLE (culto_id uuid, usuario_id uuid, igreja_id uuid, tipo text, titulo text)
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  WITH alvo AS (
    SELECT DISTINCT ON (e.culto_id, m.usuario_id) e.culto_id, m.usuario_id, c.igreja_id, c.tipo::text AS tipo, c.titulo
      FROM escalas e
      JOIN cultos c ON c.id = e.culto_id
      JOIN membros m ON m.id = e.membro_id
     WHERE c.data BETWEEN now() - interval '8 hours' AND now() - interval '2 hours'
       AND e.confirmacao <> 'recusado' AND e.retorno_pedido_em IS NULL AND m.usuario_id IS NOT NULL
       AND EXISTS (SELECT 1 FROM inscricoes_push i WHERE i.usuario_id = m.usuario_id)
       AND NOT EXISTS (SELECT 1 FROM culto_retornos r WHERE r.culto_id = e.culto_id AND r.usuario_id = m.usuario_id)
     ORDER BY e.culto_id, m.usuario_id
     LIMIT p_limite
  ), marcar AS (
    UPDATE escalas e SET retorno_pedido_em = now()
      FROM membros m, alvo a
     WHERE m.id = e.membro_id AND e.culto_id = a.culto_id AND m.usuario_id = a.usuario_id
    RETURNING e.id
  )
  SELECT a.culto_id, a.usuario_id, a.igreja_id, a.tipo, a.titulo FROM alvo a WHERE EXISTS (SELECT 1 FROM marcar);
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION mgb_retornos_pedir(integer) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION mgb_retornos_pedir(integer) TO mgb_app;
