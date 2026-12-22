CREATE TABLE "roteiro_momentos" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"igreja_id" uuid NOT NULL,
	"culto_id" uuid NOT NULL,
	"posicao" integer DEFAULT 0 NOT NULL,
	"ordem" integer NOT NULL,
	"titulo" text NOT NULL,
	"duracao_min" integer,
	"responsavel" text,
	"notas" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "roteiro_momentos" ADD CONSTRAINT "roteiro_momentos_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roteiro_momentos" ADD CONSTRAINT "roteiro_momentos_culto_id_cultos_id_fk" FOREIGN KEY ("culto_id") REFERENCES "public"."cultos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "roteiro_momentos_culto_id_idx" ON "roteiro_momentos" USING btree ("culto_id");--> statement-breakpoint
CREATE INDEX "roteiro_momentos_igreja_id_idx" ON "roteiro_momentos" USING btree ("igreja_id");--> statement-breakpoint
-- Escrito à mão: todo membro lê o roteiro; só a liderança monta (também barrado no banco).
ALTER TABLE roteiro_momentos ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY ler_da_igreja ON roteiro_momentos FOR SELECT USING (igreja_id = mgb_igreja_atual());
--> statement-breakpoint
CREATE POLICY lideranca_escreve ON roteiro_momentos FOR ALL
  USING (igreja_id = mgb_igreja_atual() AND EXISTS (SELECT 1 FROM membros m WHERE m.igreja_id = roteiro_momentos.igreja_id
    AND m.usuario_id = mgb_usuario_atual() AND m.papel IN ('lider', 'admin')))
  WITH CHECK (igreja_id = mgb_igreja_atual() AND EXISTS (SELECT 1 FROM membros m WHERE m.igreja_id = roteiro_momentos.igreja_id
    AND m.usuario_id = mgb_usuario_atual() AND m.papel IN ('lider', 'admin'))
    AND EXISTS (SELECT 1 FROM cultos c WHERE c.id = culto_id AND c.igreja_id = mgb_igreja_atual()));
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON roteiro_momentos TO mgb_app;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON roteiro_momentos FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
