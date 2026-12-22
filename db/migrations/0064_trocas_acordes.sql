CREATE TABLE "trocas_acordes" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"de" text NOT NULL,
	"para" text NOT NULL,
	"recorde" integer NOT NULL,
	"ultima" integer NOT NULL,
	"vezes" integer NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "trocas_acordes_valores" CHECK ("trocas_acordes"."ultima" between 0 and "trocas_acordes"."recorde" and "trocas_acordes"."vezes" > 0)
);
--> statement-breakpoint
ALTER TABLE "trocas_acordes" ADD CONSTRAINT "trocas_acordes_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "trocas_acordes_par" ON "trocas_acordes" USING btree ("usuario_id","de","para");
--> statement-breakpoint
-- Escrito à mão: cada pessoa só vê e escreve o próprio recorde.
ALTER TABLE trocas_acordes ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY proprias_trocas ON trocas_acordes USING (usuario_id = mgb_usuario_atual()) WITH CHECK (usuario_id = mgb_usuario_atual());
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON trocas_acordes TO mgb_app;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON trocas_acordes FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
