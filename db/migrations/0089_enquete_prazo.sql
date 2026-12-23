ALTER TABLE "conversa_enquetes" ADD COLUMN "encerra_em" timestamp with time zone;--> statement-breakpoint
-- Escrito à mão: quem fez a enquete ou a liderança põe ou tira o prazo (reabrir tira). Passou do prazo, ninguém vota nem tira o voto.
GRANT UPDATE (encerra_em) ON conversa_enquetes TO mgb_app;--> statement-breakpoint
DROP POLICY votar ON conversa_votos;--> statement-breakpoint
CREATE POLICY votar ON conversa_votos FOR INSERT
  WITH CHECK (igreja_id = mgb_igreja_atual() AND usuario_id = mgb_usuario_atual()
    AND EXISTS (SELECT 1 FROM conversa_mensagens c JOIN conversa_enquetes e ON e.mensagem_id = c.id
      WHERE c.id = conversa_votos.mensagem_id AND c.igreja_id = conversa_votos.igreja_id AND c.apagada_em IS NULL
        AND e.encerrada_em IS NULL AND (e.encerra_em IS NULL OR e.encerra_em > now())
        AND conversa_votos.opcao < cardinality(e.opcoes)));--> statement-breakpoint
DROP POLICY tirar_voto ON conversa_votos;--> statement-breakpoint
CREATE POLICY tirar_voto ON conversa_votos FOR DELETE
  USING (igreja_id = mgb_igreja_atual() AND usuario_id = mgb_usuario_atual()
    AND EXISTS (SELECT 1 FROM conversa_enquetes e WHERE e.mensagem_id = conversa_votos.mensagem_id
      AND e.encerrada_em IS NULL AND (e.encerra_em IS NULL OR e.encerra_em > now())));
