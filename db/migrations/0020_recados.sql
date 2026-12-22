CREATE TABLE "recados" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"igreja_id" uuid NOT NULL,
	"autor_id" uuid,
	"texto" text NOT NULL,
	"fixado" boolean DEFAULT false NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "recados" ADD CONSTRAINT "recados_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recados" ADD CONSTRAINT "recados_autor_id_usuarios_id_fk" FOREIGN KEY ("autor_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "recados_igreja_id_idx" ON "recados" USING btree ("igreja_id");--> statement-breakpoint
-- Escrito à mão: todo membro lê o mural da igreja; só a liderança escreve, fixa e apaga.
ALTER TABLE recados ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY ler_da_igreja ON recados FOR SELECT USING (igreja_id = mgb_igreja_atual());
--> statement-breakpoint
CREATE POLICY lideranca_escreve ON recados FOR ALL
  USING (igreja_id = mgb_igreja_atual() AND EXISTS (SELECT 1 FROM membros m WHERE m.igreja_id = recados.igreja_id
    AND m.usuario_id = mgb_usuario_atual() AND m.papel IN ('lider', 'admin')))
  WITH CHECK (igreja_id = mgb_igreja_atual() AND EXISTS (SELECT 1 FROM membros m WHERE m.igreja_id = recados.igreja_id
    AND m.usuario_id = mgb_usuario_atual() AND m.papel IN ('lider', 'admin')));
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON recados TO mgb_app;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON recados FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
