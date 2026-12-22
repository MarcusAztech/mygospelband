CREATE TABLE "pedidos_disponibilidade" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"igreja_id" uuid NOT NULL,
	"mes" text NOT NULL,
	"prazo" timestamp with time zone NOT NULL,
	"autor_id" uuid,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pedidos_disponibilidade_mes" UNIQUE("igreja_id","mes")
);
--> statement-breakpoint
CREATE TABLE "respostas_disponibilidade" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"igreja_id" uuid NOT NULL,
	"pedido_id" uuid NOT NULL,
	"membro_id" uuid NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "respostas_disponibilidade_uma" UNIQUE("pedido_id","membro_id")
);
--> statement-breakpoint
ALTER TABLE "pedidos_disponibilidade" ADD CONSTRAINT "pedidos_disponibilidade_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pedidos_disponibilidade" ADD CONSTRAINT "pedidos_disponibilidade_autor_id_usuarios_id_fk" FOREIGN KEY ("autor_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "respostas_disponibilidade" ADD CONSTRAINT "respostas_disponibilidade_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "respostas_disponibilidade" ADD CONSTRAINT "respostas_disponibilidade_pedido_id_pedidos_disponibilidade_id_fk" FOREIGN KEY ("pedido_id") REFERENCES "public"."pedidos_disponibilidade"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "respostas_disponibilidade" ADD CONSTRAINT "respostas_disponibilidade_membro_id_membros_id_fk" FOREIGN KEY ("membro_id") REFERENCES "public"."membros"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "respostas_disponibilidade_pedido_idx" ON "respostas_disponibilidade" USING btree ("pedido_id");--> statement-breakpoint
-- Escrito à mão: todos da igreja leem; só a liderança cria e apaga pedidos.
ALTER TABLE pedidos_disponibilidade ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY ler_da_igreja ON pedidos_disponibilidade FOR SELECT USING (igreja_id = mgb_igreja_atual());
--> statement-breakpoint
CREATE POLICY lideranca_escreve ON pedidos_disponibilidade FOR ALL
  USING (igreja_id = mgb_igreja_atual() AND EXISTS (SELECT 1 FROM membros m WHERE m.igreja_id = pedidos_disponibilidade.igreja_id
    AND m.usuario_id = mgb_usuario_atual() AND m.papel IN ('lider', 'admin')))
  WITH CHECK (igreja_id = mgb_igreja_atual() AND EXISTS (SELECT 1 FROM membros m WHERE m.igreja_id = pedidos_disponibilidade.igreja_id
    AND m.usuario_id = mgb_usuario_atual() AND m.papel IN ('lider', 'admin')));
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON pedidos_disponibilidade TO mgb_app;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON pedidos_disponibilidade FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
--> statement-breakpoint
-- Cada um responde por si; todos da igreja veem quem já respondeu.
ALTER TABLE respostas_disponibilidade ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY ler_da_igreja ON respostas_disponibilidade FOR SELECT USING (igreja_id = mgb_igreja_atual());
--> statement-breakpoint
CREATE POLICY cada_um_responde ON respostas_disponibilidade FOR ALL
  USING (igreja_id = mgb_igreja_atual() AND EXISTS (SELECT 1 FROM membros m WHERE m.id = respostas_disponibilidade.membro_id
    AND m.igreja_id = respostas_disponibilidade.igreja_id AND m.usuario_id = mgb_usuario_atual()))
  WITH CHECK (igreja_id = mgb_igreja_atual() AND EXISTS (SELECT 1 FROM membros m WHERE m.id = respostas_disponibilidade.membro_id
    AND m.igreja_id = respostas_disponibilidade.igreja_id AND m.usuario_id = mgb_usuario_atual()));
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON respostas_disponibilidade TO mgb_app;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON respostas_disponibilidade FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
