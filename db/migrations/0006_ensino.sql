CREATE TABLE "nivelamentos" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"instrumento" "instrumento" NOT NULL,
	"respostas" jsonb NOT NULL,
	"nivel_sugerido" integer NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "progresso_aulas" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"aula_id" text NOT NULL,
	"melhor_nota" integer NOT NULL,
	"tentativas" integer DEFAULT 1 NOT NULL,
	"concluida" boolean DEFAULT false NOT NULL,
	"concluida_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "nivelamentos" ADD CONSTRAINT "nivelamentos_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "progresso_aulas" ADD CONSTRAINT "progresso_aulas_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "progresso_aulas_usuario_aula" ON "progresso_aulas" USING btree ("usuario_id","aula_id");--> statement-breakpoint
-- Escrito à mão: cada pessoa só vê e muda o próprio progresso e nivelamento.
ALTER TABLE progresso_aulas ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY proprio_progresso ON progresso_aulas USING (usuario_id = mgb_usuario_atual()) WITH CHECK (usuario_id = mgb_usuario_atual());
--> statement-breakpoint
ALTER TABLE nivelamentos ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY proprio_nivelamento ON nivelamentos USING (usuario_id = mgb_usuario_atual()) WITH CHECK (usuario_id = mgb_usuario_atual());
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON progresso_aulas, nivelamentos TO mgb_app;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON progresso_aulas FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON nivelamentos FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
