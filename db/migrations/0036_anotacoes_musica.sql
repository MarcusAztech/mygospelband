CREATE TABLE "anotacoes_musica" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"igreja_id" uuid NOT NULL,
	"usuario_id" uuid NOT NULL,
	"musica_id" uuid NOT NULL,
	"texto" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "anotacoes_musica" ADD CONSTRAINT "anotacoes_musica_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "anotacoes_musica" ADD CONSTRAINT "anotacoes_musica_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "anotacoes_musica" ADD CONSTRAINT "anotacoes_musica_musica_id_musicas_id_fk" FOREIGN KEY ("musica_id") REFERENCES "public"."musicas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "anotacoes_musica_pessoa_musica" ON "anotacoes_musica" USING btree ("usuario_id","igreja_id","musica_id");--> statement-breakpoint
CREATE INDEX "anotacoes_musica_musica_id_idx" ON "anotacoes_musica" USING btree ("musica_id");--> statement-breakpoint
CREATE INDEX "anotacoes_musica_igreja_id_idx" ON "anotacoes_musica" USING btree ("igreja_id");--> statement-breakpoint
-- Escrito à mão: a anotação é pessoal. Só quem escreveu enxerga, e só dentro da igreja do pedido. Nem a liderança vê.
ALTER TABLE anotacoes_musica ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY proprias_anotacoes ON anotacoes_musica
  USING (usuario_id = mgb_usuario_atual() AND igreja_id = mgb_igreja_atual())
  WITH CHECK (usuario_id = mgb_usuario_atual() AND igreja_id = mgb_igreja_atual());
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON anotacoes_musica TO mgb_app;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON anotacoes_musica FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
--> statement-breakpoint
-- Ao juntar músicas repetidas, a anotação de cada pessoa vai para a música que fica. Quem anotou nas duas fica com os dois textos.
CREATE OR REPLACE FUNCTION mgb_juntar_musicas(p_fica uuid, p_repetida uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_igreja uuid := mgb_igreja_atual();
BEGIN
  IF p_fica = p_repetida
     OR NOT EXISTS (SELECT 1 FROM membros WHERE igreja_id = v_igreja AND usuario_id = mgb_usuario_atual() AND papel IN ('lider', 'admin'))
     OR NOT EXISTS (SELECT 1 FROM musicas WHERE id = p_repetida AND igreja_id = v_igreja)
     OR NOT EXISTS (SELECT 1 FROM musicas WHERE id = p_fica AND (igreja_id = v_igreja OR igreja_id IS NULL) AND retirada_em IS NULL)
  THEN RETURN false; END IF;
  UPDATE treinos_musica SET musica_id = p_fica WHERE musica_id = p_repetida AND igreja_id = v_igreja;
  UPDATE sugestoes_musica s SET musica_id = p_fica WHERE s.musica_id = p_repetida AND s.igreja_id = v_igreja
     AND NOT EXISTS (SELECT 1 FROM sugestoes_musica f WHERE f.musica_id = p_fica AND f.membro_id = s.membro_id);
  UPDATE anotacoes_musica f SET texto = f.texto || E'\n' || r.texto FROM anotacoes_musica r
   WHERE f.musica_id = p_fica AND r.musica_id = p_repetida AND f.igreja_id = v_igreja AND r.igreja_id = v_igreja AND f.usuario_id = r.usuario_id;
  UPDATE anotacoes_musica a SET musica_id = p_fica WHERE a.musica_id = p_repetida AND a.igreja_id = v_igreja
     AND NOT EXISTS (SELECT 1 FROM anotacoes_musica f WHERE f.musica_id = p_fica AND f.igreja_id = v_igreja AND f.usuario_id = a.usuario_id);
  RETURN true;
END;
$$;
