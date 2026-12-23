ALTER TABLE "ministerios" ADD COLUMN "mensagem_fixada_id" uuid;--> statement-breakpoint
ALTER TABLE "ministerios" ADD CONSTRAINT "ministerios_mensagem_fixada_fk" FOREIGN KEY ("mensagem_fixada_id") REFERENCES "conversa_mensagens"("id") ON DELETE SET NULL;
