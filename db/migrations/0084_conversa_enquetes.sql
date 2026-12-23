CREATE TABLE "conversa_enquetes" (
	"mensagem_id" uuid PRIMARY KEY NOT NULL,
	"igreja_id" uuid NOT NULL,
	"opcoes" text[] DEFAULT '{}'::text[] NOT NULL,
	"multipla" boolean DEFAULT false NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "conversa_votos" (
	"igreja_id" uuid NOT NULL,
	"mensagem_id" uuid NOT NULL,
	"usuario_id" uuid NOT NULL,
	"opcao" smallint NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "conversa_votos_mensagem_id_usuario_id_opcao_pk" PRIMARY KEY("mensagem_id","usuario_id","opcao")
);
--> statement-breakpoint
ALTER TABLE "conversa_enquetes" ADD CONSTRAINT "conversa_enquetes_mensagem_id_conversa_mensagens_id_fk" FOREIGN KEY ("mensagem_id") REFERENCES "public"."conversa_mensagens"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversa_enquetes" ADD CONSTRAINT "conversa_enquetes_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversa_votos" ADD CONSTRAINT "conversa_votos_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversa_votos" ADD CONSTRAINT "conversa_votos_mensagem_id_conversa_enquetes_mensagem_id_fk" FOREIGN KEY ("mensagem_id") REFERENCES "public"."conversa_enquetes"("mensagem_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversa_votos" ADD CONSTRAINT "conversa_votos_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "conversa_enquetes_igreja_id_idx" ON "conversa_enquetes" USING btree ("igreja_id");--> statement-breakpoint
CREATE INDEX "conversa_votos_igreja_id_idx" ON "conversa_votos" USING btree ("igreja_id");--> statement-breakpoint
CREATE INDEX "conversa_votos_usuario_id_idx" ON "conversa_votos" USING btree ("usuario_id");--> statement-breakpoint
ALTER TABLE "conversa_enquetes" ADD CONSTRAINT "conversa_enquetes_opcoes_ck" CHECK (cardinality(opcoes) BETWEEN 2 AND 6);--> statement-breakpoint
ALTER TABLE "conversa_votos" ADD CONSTRAINT "conversa_votos_opcao_ck" CHECK (opcao BETWEEN 0 AND 5);--> statement-breakpoint
ALTER TABLE conversa_enquetes ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE conversa_votos ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
-- Vê a enquete (e os votos) quem vê a mensagem (a RLS de conversa_mensagens vale dentro do EXISTS).
CREATE POLICY ler_enquete ON conversa_enquetes FOR SELECT
  USING (igreja_id = mgb_igreja_atual() AND EXISTS (SELECT 1 FROM conversa_mensagens c WHERE c.id = mensagem_id));--> statement-breakpoint
-- Só quem escreveu a mensagem põe a enquete nela.
CREATE POLICY criar_enquete ON conversa_enquetes FOR INSERT
  WITH CHECK (igreja_id = mgb_igreja_atual()
    AND EXISTS (SELECT 1 FROM conversa_mensagens c WHERE c.id = mensagem_id AND c.igreja_id = conversa_enquetes.igreja_id AND c.autor_id = mgb_usuario_atual()));--> statement-breakpoint
CREATE POLICY ler_votos ON conversa_votos FOR SELECT
  USING (igreja_id = mgb_igreja_atual() AND EXISTS (SELECT 1 FROM conversa_mensagens c WHERE c.id = mensagem_id));--> statement-breakpoint
-- Vota só em nome próprio, numa opção que existe, numa mensagem que pode ler e que não foi apagada.
CREATE POLICY votar ON conversa_votos FOR INSERT
  WITH CHECK (igreja_id = mgb_igreja_atual() AND usuario_id = mgb_usuario_atual()
    AND EXISTS (SELECT 1 FROM conversa_mensagens c JOIN conversa_enquetes e ON e.mensagem_id = c.id
      WHERE c.id = conversa_votos.mensagem_id AND c.igreja_id = conversa_votos.igreja_id AND c.apagada_em IS NULL AND conversa_votos.opcao < cardinality(e.opcoes)));--> statement-breakpoint
-- Tira só o próprio voto.
CREATE POLICY tirar_voto ON conversa_votos FOR DELETE
  USING (igreja_id = mgb_igreja_atual() AND usuario_id = mgb_usuario_atual());--> statement-breakpoint
GRANT SELECT, INSERT ON conversa_enquetes TO mgb_app;--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON conversa_votos TO mgb_app;
