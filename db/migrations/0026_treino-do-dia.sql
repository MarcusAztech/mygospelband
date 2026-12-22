CREATE TABLE "metas_pratica" (
	"usuario_id" uuid PRIMARY KEY NOT NULL,
	"minutos" integer NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "metas_pratica_minutos" CHECK ("metas_pratica"."minutos" between 10 and 30)
);
--> statement-breakpoint
CREATE TABLE "praticas" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"dia" date NOT NULL,
	"instrumento" "instrumento" NOT NULL,
	"aula_id" text,
	"revisao" boolean DEFAULT false NOT NULL,
	"inteira" boolean DEFAULT false NOT NULL,
	"nota" integer NOT NULL,
	"minutos" integer NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "progresso_aulas" ADD COLUMN "revisar_em" date;--> statement-breakpoint
ALTER TABLE "progresso_aulas" ADD COLUMN "intervalo_dias" integer;--> statement-breakpoint
ALTER TABLE "metas_pratica" ADD CONSTRAINT "metas_pratica_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "praticas" ADD CONSTRAINT "praticas_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "praticas_usuario_dia" ON "praticas" USING btree ("usuario_id","dia");
--> statement-breakpoint
-- Escrito à mão: prática e meta são só da própria pessoa, como o progresso.
ALTER TABLE praticas ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY proprias_praticas ON praticas USING (usuario_id = mgb_usuario_atual()) WITH CHECK (usuario_id = mgb_usuario_atual());
--> statement-breakpoint
ALTER TABLE metas_pratica ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY propria_meta ON metas_pratica USING (usuario_id = mgb_usuario_atual()) WITH CHECK (usuario_id = mgb_usuario_atual());
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON praticas, metas_pratica TO mgb_app;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON praticas FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON metas_pratica FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
--> statement-breakpoint
-- Quem já praticava não começa do zero: as aulas concluídas entram na revisão e contam nos dias, e os treinos de música também.
UPDATE progresso_aulas SET intervalo_dias = 3, revisar_em = (concluida_em AT TIME ZONE 'America/Sao_Paulo')::date + 3
  WHERE concluida AND concluida_em IS NOT NULL;
--> statement-breakpoint
INSERT INTO praticas (usuario_id, dia, instrumento, aula_id, nota, minutos, criado_em)
  SELECT usuario_id, (concluida_em AT TIME ZONE 'America/Sao_Paulo')::date, split_part(aula_id, '-', 1)::instrumento, aula_id, melhor_nota, 5, concluida_em
  FROM progresso_aulas
  WHERE concluida AND concluida_em IS NOT NULL
    AND split_part(aula_id, '-', 1) IN ('teclado', 'voz', 'violao', 'guitarra', 'baixo', 'bateria');
--> statement-breakpoint
INSERT INTO praticas (usuario_id, dia, instrumento, inteira, nota, minutos, criado_em)
  SELECT usuario_id, (criado_em AT TIME ZONE 'America/Sao_Paulo')::date, instrumento, inteira, nota, 5, criado_em
  FROM treinos_musica;
