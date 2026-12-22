CREATE TABLE "pedidos_ministerio" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"igreja_id" uuid NOT NULL,
	"ministerio_id" uuid NOT NULL,
	"membro_id" uuid NOT NULL,
	"instrumentos" "instrumento"[] DEFAULT '{}' NOT NULL,
	"recado" text,
	"estado" text DEFAULT 'pendente' NOT NULL,
	"decidido_por" uuid,
	"decidido_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "pedidos_ministerio" ADD CONSTRAINT "pedidos_ministerio_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pedidos_ministerio" ADD CONSTRAINT "pedidos_ministerio_ministerio_id_ministerios_id_fk" FOREIGN KEY ("ministerio_id") REFERENCES "public"."ministerios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pedidos_ministerio" ADD CONSTRAINT "pedidos_ministerio_membro_id_membros_id_fk" FOREIGN KEY ("membro_id") REFERENCES "public"."membros"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pedidos_ministerio" ADD CONSTRAINT "pedidos_ministerio_decidido_por_usuarios_id_fk" FOREIGN KEY ("decidido_por") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "pedidos_ministerio_um_pendente" ON "pedidos_ministerio" USING btree ("ministerio_id","membro_id") WHERE estado = 'pendente';--> statement-breakpoint
CREATE INDEX "pedidos_ministerio_igreja_id_idx" ON "pedidos_ministerio" USING btree ("igreja_id");--> statement-breakpoint
CREATE INDEX "pedidos_ministerio_membro_id_idx" ON "pedidos_ministerio" USING btree ("membro_id");
--> statement-breakpoint
--> statement-breakpoint
ALTER TABLE pedidos_ministerio ADD CONSTRAINT pedidos_ministerio_estado CHECK (estado IN ('pendente', 'aceito', 'recusado'));
--> statement-breakpoint
ALTER TABLE pedidos_ministerio ADD CONSTRAINT pedidos_ministerio_recado CHECK (recado IS NULL OR length(recado) <= 500);
--> statement-breakpoint
ALTER TABLE pedidos_ministerio ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY ler_o_meu_ou_lideranca ON pedidos_ministerio FOR SELECT
  USING (igreja_id = mgb_igreja_atual() AND (
    EXISTS (SELECT 1 FROM membros m WHERE m.id = pedidos_ministerio.membro_id AND m.usuario_id = mgb_usuario_atual())
    OR EXISTS (SELECT 1 FROM membros m WHERE m.igreja_id = pedidos_ministerio.igreja_id AND m.usuario_id = mgb_usuario_atual() AND m.papel IN ('lider', 'admin'))));
--> statement-breakpoint
CREATE POLICY pedir_por_mim ON pedidos_ministerio FOR INSERT
  WITH CHECK (igreja_id = mgb_igreja_atual() AND estado = 'pendente' AND decidido_por IS NULL
    AND EXISTS (SELECT 1 FROM membros m WHERE m.id = membro_id AND m.igreja_id = mgb_igreja_atual() AND m.usuario_id = mgb_usuario_atual())
    AND EXISTS (SELECT 1 FROM ministerios mi WHERE mi.id = ministerio_id AND mi.igreja_id = mgb_igreja_atual()));
--> statement-breakpoint
CREATE POLICY lideranca_decide ON pedidos_ministerio FOR UPDATE
  USING (igreja_id = mgb_igreja_atual() AND EXISTS (SELECT 1 FROM membros m WHERE m.igreja_id = pedidos_ministerio.igreja_id
    AND m.usuario_id = mgb_usuario_atual() AND m.papel IN ('lider', 'admin')))
  WITH CHECK (igreja_id = mgb_igreja_atual());
--> statement-breakpoint
CREATE POLICY cancelar_o_meu ON pedidos_ministerio FOR DELETE
  USING (igreja_id = mgb_igreja_atual() AND estado = 'pendente'
    AND EXISTS (SELECT 1 FROM membros m WHERE m.id = pedidos_ministerio.membro_id AND m.usuario_id = mgb_usuario_atual()));
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON pedidos_ministerio TO mgb_app;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON pedidos_ministerio FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
