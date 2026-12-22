CREATE TABLE "inscricoes_push" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"endpoint" text NOT NULL,
	"p256dh" text NOT NULL,
	"auth" text NOT NULL,
	"aparelho" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inscricoes_push_endpoint" UNIQUE("endpoint")
);
--> statement-breakpoint
CREATE TABLE "push_chaves" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"publica" text NOT NULL,
	"privada" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "push_chaves_uma" CHECK (id = 1)
);
--> statement-breakpoint
ALTER TABLE "inscricoes_push" ADD CONSTRAINT "inscricoes_push_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "inscricoes_push_usuario_id_idx" ON "inscricoes_push" USING btree ("usuario_id");--> statement-breakpoint
-- Escrito à mão: cada pessoa vê e tira só os próprios aparelhos. A inscrição passa pela função abaixo,
-- porque o mesmo navegador pode ter sido de outra conta (o endpoint é único e a linha antiga fica invisível pela RLS).
ALTER TABLE inscricoes_push ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY proprias_inscricoes ON inscricoes_push USING (usuario_id = mgb_usuario_atual());
--> statement-breakpoint
GRANT SELECT, DELETE ON inscricoes_push TO mgb_app;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON inscricoes_push FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
--> statement-breakpoint
-- push_chaves fica fechada (RLS sem política, sem GRANT); só as funções mexem.
ALTER TABLE push_chaves ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON push_chaves FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
--> statement-breakpoint
-- Guarda o aparelho para quem está logado. Se o navegador era de outra conta, passa a ser desta. Até 10 aparelhos por pessoa.
CREATE FUNCTION mgb_push_inscrever(p_endpoint text, p_p256dh text, p_auth text, p_aparelho text) RETURNS uuid
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_usuario uuid := mgb_usuario_atual();
  v_id uuid;
BEGIN
  IF v_usuario IS NULL THEN RAISE EXCEPTION 'sem usuário'; END IF;
  INSERT INTO inscricoes_push (usuario_id, endpoint, p256dh, auth, aparelho)
  VALUES (v_usuario, p_endpoint, p_p256dh, p_auth, p_aparelho)
  ON CONFLICT ON CONSTRAINT inscricoes_push_endpoint DO UPDATE
    SET usuario_id = EXCLUDED.usuario_id, p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth, aparelho = EXCLUDED.aparelho
  RETURNING id INTO v_id;
  DELETE FROM inscricoes_push WHERE usuario_id = v_usuario AND id NOT IN (
    SELECT id FROM inscricoes_push WHERE usuario_id = v_usuario ORDER BY alterado_em DESC, criado_em DESC LIMIT 10);
  RETURN v_id;
END;
$$;
--> statement-breakpoint
-- Para o serviço de avisos: os aparelhos de cada pessoa.
CREATE FUNCTION mgb_push_de(p_usuarios uuid[])
RETURNS TABLE (usuario_id uuid, endpoint text, p256dh text, auth text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT i.usuario_id, i.endpoint, i.p256dh, i.auth FROM inscricoes_push i WHERE i.usuario_id = ANY (p_usuarios);
$$;
--> statement-breakpoint
-- O serviço de push respondeu que o aparelho não existe mais (404/410).
CREATE FUNCTION mgb_push_remover(p_endpoint text) RETURNS void
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  DELETE FROM inscricoes_push WHERE endpoint = p_endpoint;
$$;
--> statement-breakpoint
-- Chaves VAPID: a primeira API que sobe grava as suas; as seguintes recebem as já guardadas.
CREATE FUNCTION mgb_push_chaves(p_publica text, p_privada text) RETURNS TABLE (publica text, privada text)
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  INSERT INTO push_chaves (id, publica, privada) VALUES (1, p_publica, p_privada) ON CONFLICT (id) DO NOTHING;
  RETURN QUERY SELECT c.publica, c.privada FROM push_chaves c WHERE c.id = 1;
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION mgb_push_inscrever(text, text, text, text), mgb_push_de(uuid[]), mgb_push_remover(text), mgb_push_chaves(text, text) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION mgb_push_inscrever(text, text, text, text), mgb_push_de(uuid[]), mgb_push_remover(text), mgb_push_chaves(text, text) TO mgb_app;
