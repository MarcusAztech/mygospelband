ALTER TABLE "usuarios" ADD COLUMN "push_silenciados" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_push_silenciados_validos"
  CHECK (push_silenciados <@ ARRAY['escala', 'lideranca', 'conversa', 'estudo']::text[]);
--> statement-breakpoint
-- Inscrições de quem aceita este grupo de notificação (nulo = sempre chega, como o teste).
CREATE FUNCTION mgb_push_de(p_usuarios uuid[], p_categoria text)
RETURNS TABLE (usuario_id uuid, endpoint text, p256dh text, auth text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT i.usuario_id, i.endpoint, i.p256dh, i.auth
    FROM inscricoes_push i JOIN usuarios u ON u.id = i.usuario_id
   WHERE i.usuario_id = ANY (p_usuarios)
     AND (p_categoria IS NULL OR NOT (p_categoria = ANY (u.push_silenciados)));
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION mgb_push_de(uuid[], text) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION mgb_push_de(uuid[], text) TO mgb_app;
