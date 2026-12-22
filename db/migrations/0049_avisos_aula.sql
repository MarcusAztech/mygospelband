CREATE TABLE "avisos_aula" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"aula_id" text NOT NULL,
	"texto" text NOT NULL,
	"resolvido_em" timestamp with time zone,
	"resposta" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "avisos_aula" ADD CONSTRAINT "avisos_aula_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "avisos_aula_um_aberto" ON "avisos_aula" USING btree ("usuario_id","aula_id") WHERE "avisos_aula"."resolvido_em" is null;--> statement-breakpoint
-- Escrito à mão: cada um vê e cria os próprios avisos; só quem revisa vê os de todos e resolve.
ALTER TABLE avisos_aula ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY ver_aviso ON avisos_aula FOR SELECT USING (usuario_id = mgb_usuario_atual() OR mgb_sou_revisor());
--> statement-breakpoint
CREATE POLICY criar_aviso ON avisos_aula FOR INSERT WITH CHECK (usuario_id = mgb_usuario_atual() AND resolvido_em IS NULL AND resposta IS NULL);
--> statement-breakpoint
CREATE POLICY resolver_aviso ON avisos_aula FOR UPDATE USING (mgb_sou_revisor()) WITH CHECK (mgb_sou_revisor());
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON avisos_aula TO mgb_app;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON avisos_aula FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
