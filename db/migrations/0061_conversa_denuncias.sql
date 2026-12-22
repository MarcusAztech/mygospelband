CREATE TABLE "conversa_denuncias" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"igreja_id" uuid NOT NULL,
	"mensagem_id" uuid NOT NULL,
	"denunciante_id" uuid NOT NULL,
	"texto" text NOT NULL,
	"motivo" text,
	"resolvida_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "conversa_silenciados" (
	"igreja_id" uuid NOT NULL,
	"usuario_id" uuid NOT NULL,
	"silenciado_id" uuid NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "conversa_silenciados_igreja_id_usuario_id_silenciado_id_pk" PRIMARY KEY("igreja_id","usuario_id","silenciado_id")
);
--> statement-breakpoint
ALTER TABLE "conversa_denuncias" ADD CONSTRAINT "conversa_denuncias_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversa_denuncias" ADD CONSTRAINT "conversa_denuncias_mensagem_id_conversa_mensagens_id_fk" FOREIGN KEY ("mensagem_id") REFERENCES "public"."conversa_mensagens"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversa_denuncias" ADD CONSTRAINT "conversa_denuncias_denunciante_id_usuarios_id_fk" FOREIGN KEY ("denunciante_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversa_silenciados" ADD CONSTRAINT "conversa_silenciados_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversa_silenciados" ADD CONSTRAINT "conversa_silenciados_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversa_silenciados" ADD CONSTRAINT "conversa_silenciados_silenciado_id_usuarios_id_fk" FOREIGN KEY ("silenciado_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "conversa_denuncias_unica" ON "conversa_denuncias" USING btree ("mensagem_id","denunciante_id");--> statement-breakpoint
CREATE INDEX "conversa_denuncias_igreja_id_idx" ON "conversa_denuncias" USING btree ("igreja_id");--> statement-breakpoint
CREATE INDEX "conversa_denuncias_denunciante_id_idx" ON "conversa_denuncias" USING btree ("denunciante_id");--> statement-breakpoint
CREATE INDEX "conversa_silenciados_usuario_id_idx" ON "conversa_silenciados" USING btree ("usuario_id");--> statement-breakpoint
CREATE INDEX "conversa_silenciados_silenciado_id_idx" ON "conversa_silenciados" USING btree ("silenciado_id");--> statement-breakpoint
-- Escrito à mão. A mensagem é minha? Quem escreveu não vê nem resolve a denúncia contra ela, mesmo sendo da liderança.
CREATE FUNCTION mgb_mensagem_minha(p_mensagem uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM conversa_mensagens c WHERE c.id = p_mensagem AND c.autor_id = mgb_usuario_atual())
$$;
--> statement-breakpoint
-- Quem me silenciou nesta igreja, só para o servidor não mandar aviso meu a essas pessoas. Nenhuma rota devolve isso.
CREATE FUNCTION mgb_quem_me_silenciou() RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT s.usuario_id FROM conversa_silenciados s WHERE s.igreja_id = mgb_igreja_atual() AND s.silenciado_id = mgb_usuario_atual()
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION mgb_mensagem_minha(uuid), mgb_quem_me_silenciou() FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION mgb_mensagem_minha(uuid), mgb_quem_me_silenciou() TO mgb_app;
--> statement-breakpoint
ALTER TABLE conversa_denuncias ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY ler_denuncia ON conversa_denuncias FOR SELECT
  USING (igreja_id = mgb_igreja_atual() AND (denunciante_id = mgb_usuario_atual() OR (NOT mgb_mensagem_minha(mensagem_id)
    AND EXISTS (SELECT 1 FROM membros m WHERE m.igreja_id = conversa_denuncias.igreja_id AND m.usuario_id = mgb_usuario_atual() AND m.papel IN ('lider', 'admin')))));
--> statement-breakpoint
-- A mensagem precisa ser visível para quem denuncia (a RLS de conversa_mensagens vale aqui dentro).
CREATE POLICY denunciar ON conversa_denuncias FOR INSERT
  WITH CHECK (igreja_id = mgb_igreja_atual() AND denunciante_id = mgb_usuario_atual() AND NOT mgb_mensagem_minha(mensagem_id)
    AND EXISTS (SELECT 1 FROM conversa_mensagens c WHERE c.id = mensagem_id AND c.igreja_id = mgb_igreja_atual()));
--> statement-breakpoint
CREATE POLICY resolver_denuncia ON conversa_denuncias FOR UPDATE
  USING (igreja_id = mgb_igreja_atual() AND (denunciante_id = mgb_usuario_atual() OR (NOT mgb_mensagem_minha(mensagem_id)
    AND EXISTS (SELECT 1 FROM membros m WHERE m.igreja_id = conversa_denuncias.igreja_id AND m.usuario_id = mgb_usuario_atual() AND m.papel IN ('lider', 'admin')))))
  WITH CHECK (igreja_id = mgb_igreja_atual());
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON conversa_denuncias TO mgb_app;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON conversa_denuncias FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
--> statement-breakpoint
ALTER TABLE conversa_silenciados ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY meus_silenciados ON conversa_silenciados
  USING (igreja_id = mgb_igreja_atual() AND usuario_id = mgb_usuario_atual())
  WITH CHECK (igreja_id = mgb_igreja_atual() AND usuario_id = mgb_usuario_atual());
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON conversa_silenciados TO mgb_app;
