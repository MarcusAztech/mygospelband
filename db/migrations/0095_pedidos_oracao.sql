CREATE TABLE "oracoes_feitas" (
	"pedido_id" uuid NOT NULL,
	"usuario_id" uuid NOT NULL,
	"igreja_id" uuid NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "oracoes_feitas_pedido_id_usuario_id_pk" PRIMARY KEY("pedido_id","usuario_id")
);
--> statement-breakpoint
CREATE TABLE "pedidos_oracao" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"igreja_id" uuid NOT NULL,
	"ministerio_id" uuid NOT NULL,
	"autor_id" uuid NOT NULL,
	"texto" text NOT NULL,
	"so_lideranca" boolean DEFAULT false NOT NULL,
	"respondido_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "oracoes_feitas" ADD CONSTRAINT "oracoes_feitas_pedido_id_pedidos_oracao_id_fk" FOREIGN KEY ("pedido_id") REFERENCES "public"."pedidos_oracao"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oracoes_feitas" ADD CONSTRAINT "oracoes_feitas_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oracoes_feitas" ADD CONSTRAINT "oracoes_feitas_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pedidos_oracao" ADD CONSTRAINT "pedidos_oracao_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pedidos_oracao" ADD CONSTRAINT "pedidos_oracao_ministerio_id_ministerios_id_fk" FOREIGN KEY ("ministerio_id") REFERENCES "public"."ministerios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pedidos_oracao" ADD CONSTRAINT "pedidos_oracao_autor_id_usuarios_id_fk" FOREIGN KEY ("autor_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "oracoes_feitas_igreja_id_idx" ON "oracoes_feitas" USING btree ("igreja_id");--> statement-breakpoint
CREATE INDEX "oracoes_feitas_usuario_id_idx" ON "oracoes_feitas" USING btree ("usuario_id");--> statement-breakpoint
CREATE INDEX "pedidos_oracao_igreja_id_idx" ON "pedidos_oracao" USING btree ("igreja_id");--> statement-breakpoint
CREATE INDEX "pedidos_oracao_ministerio_id_idx" ON "pedidos_oracao" USING btree ("ministerio_id");--> statement-breakpoint
CREATE INDEX "pedidos_oracao_autor_id_idx" ON "pedidos_oracao" USING btree ("autor_id");--> statement-breakpoint
-- Escrito à mão. Pedido de oração pode falar de saúde e fé (dado sensível): só quem é do ministério lê,
-- "só a liderança" fica entre quem pediu e a liderança (da igreja ou do ministério), quem pediu apaga quando quiser.
CREATE OR REPLACE FUNCTION mgb_lidera_ministerio(p_ministerio uuid) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM membros m WHERE m.igreja_id = mgb_igreja_atual() AND m.usuario_id = mgb_usuario_atual() AND m.papel IN ('lider', 'admin'))
    OR EXISTS (SELECT 1 FROM ministerios mi WHERE mi.id = p_ministerio AND mi.igreja_id = mgb_igreja_atual() AND mi.lider_id = mgb_usuario_atual());
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION mgb_lidera_ministerio(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION mgb_lidera_ministerio(uuid) TO mgb_app;
--> statement-breakpoint
ALTER TABLE pedidos_oracao ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY ler_pedidos ON pedidos_oracao FOR SELECT
  USING (igreja_id = mgb_igreja_atual() AND (
    autor_id = mgb_usuario_atual()
    OR mgb_lidera_ministerio(ministerio_id)
    OR (NOT so_lideranca AND mgb_na_conversa(ministerio_id))));
--> statement-breakpoint
CREATE POLICY pedir_oracao ON pedidos_oracao FOR INSERT
  WITH CHECK (igreja_id = mgb_igreja_atual() AND autor_id = mgb_usuario_atual() AND respondido_em IS NULL
    AND EXISTS (SELECT 1 FROM ministerios mi WHERE mi.id = ministerio_id AND mi.igreja_id = mgb_igreja_atual())
    AND mgb_na_conversa(ministerio_id));
--> statement-breakpoint
CREATE POLICY autor_marca ON pedidos_oracao FOR UPDATE
  USING (igreja_id = mgb_igreja_atual() AND autor_id = mgb_usuario_atual())
  WITH CHECK (igreja_id = mgb_igreja_atual() AND autor_id = mgb_usuario_atual());
--> statement-breakpoint
CREATE POLICY apagar_pedido ON pedidos_oracao FOR DELETE
  USING (igreja_id = mgb_igreja_atual() AND (autor_id = mgb_usuario_atual() OR mgb_lidera_ministerio(ministerio_id)));
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON pedidos_oracao TO mgb_app;
--> statement-breakpoint
GRANT UPDATE (respondido_em, alterado_em) ON pedidos_oracao TO mgb_app;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON pedidos_oracao FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
--> statement-breakpoint
ALTER TABLE oracoes_feitas ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY ler_oracoes ON oracoes_feitas FOR SELECT
  USING (igreja_id = mgb_igreja_atual() AND EXISTS (SELECT 1 FROM pedidos_oracao p WHERE p.id = pedido_id));
--> statement-breakpoint
CREATE POLICY orar ON oracoes_feitas FOR INSERT
  WITH CHECK (igreja_id = mgb_igreja_atual() AND usuario_id = mgb_usuario_atual()
    AND EXISTS (SELECT 1 FROM pedidos_oracao p WHERE p.id = pedido_id AND p.igreja_id = mgb_igreja_atual()));
--> statement-breakpoint
CREATE POLICY desfazer_oracao ON oracoes_feitas FOR DELETE
  USING (igreja_id = mgb_igreja_atual() AND usuario_id = mgb_usuario_atual());
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON oracoes_feitas TO mgb_app;
