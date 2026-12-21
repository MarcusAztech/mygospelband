CREATE TABLE "pedidos_retirada" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"nome" text NOT NULL,
	"email" text NOT NULL,
	"vinculo" text NOT NULL,
	"obra" text NOT NULL,
	"autores" text NOT NULL,
	"descricao" text NOT NULL,
	"decidido_em" timestamp with time zone,
	"decidido_por" uuid,
	"decisao" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "versao_letras" (
	"versao_id" uuid PRIMARY KEY NOT NULL,
	"igreja_id" uuid NOT NULL,
	"conteudo" text,
	"tom" text,
	"origem" text NOT NULL,
	"detalhe_origem" text NOT NULL,
	"enviada_por" uuid,
	"retirada_em" timestamp with time zone,
	"retirada_motivo" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "pedidos_retirada" ADD CONSTRAINT "pedidos_retirada_decidido_por_usuarios_id_fk" FOREIGN KEY ("decidido_por") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "versao_letras" ADD CONSTRAINT "versao_letras_versao_id_musica_versoes_id_fk" FOREIGN KEY ("versao_id") REFERENCES "public"."musica_versoes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "versao_letras" ADD CONSTRAINT "versao_letras_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "versao_letras" ADD CONSTRAINT "versao_letras_enviada_por_usuarios_id_fk" FOREIGN KEY ("enviada_por") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- Escrito à mão: a letra é só da igreja, e a que foi retirada não volta pelo app.
ALTER TABLE versao_letras ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY ler_da_igreja ON versao_letras FOR SELECT USING (igreja_id = mgb_igreja_atual());
--> statement-breakpoint
CREATE POLICY criar_da_igreja ON versao_letras FOR INSERT WITH CHECK (igreja_id = mgb_igreja_atual() AND retirada_em IS NULL
  AND EXISTS (SELECT 1 FROM musica_versoes v WHERE v.id = versao_id AND v.igreja_id = mgb_igreja_atual()));
--> statement-breakpoint
CREATE POLICY alterar_da_igreja ON versao_letras FOR UPDATE USING (igreja_id = mgb_igreja_atual() AND retirada_em IS NULL)
  WITH CHECK (igreja_id = mgb_igreja_atual() AND retirada_em IS NULL);
--> statement-breakpoint
CREATE POLICY apagar_da_igreja ON versao_letras FOR DELETE USING (igreja_id = mgb_igreja_atual() AND retirada_em IS NULL);
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON versao_letras TO mgb_app;
--> statement-breakpoint
CREATE INDEX versao_letras_igreja_id_idx ON versao_letras (igreja_id);
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON versao_letras FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
--> statement-breakpoint
-- Pedidos: RLS sem política e sem GRANT, só as funções acessam (têm nome e e-mail de gente de fora).
ALTER TABLE pedidos_retirada ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON pedidos_retirada FROM mgb_app;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON pedidos_retirada FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
--> statement-breakpoint

-- Guarda o pedido e devolve os e-mails de quem revisa, para avisar. Não precisa de conta.
CREATE FUNCTION mgb_pedir_retirada(p jsonb) RETURNS text[]
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  INSERT INTO pedidos_retirada (nome, email, vinculo, obra, autores, descricao)
  VALUES (p->>'nome', p->>'email', p->>'vinculo', p->>'obra', p->>'autores', p->>'descricao');
  RETURN ARRAY(SELECT u.email::text FROM revisores r JOIN usuarios u ON u.id = r.usuario_id);
END;
$$;
--> statement-breakpoint
CREATE FUNCTION mgb_pedidos_retirada() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT COALESCE(jsonb_agg(jsonb_build_object('id', p.id, 'nome', p.nome, 'email', p.email, 'vinculo', p.vinculo, 'obra', p.obra,
           'autores', p.autores, 'descricao', p.descricao, 'criadoEm', p.criado_em) ORDER BY p.criado_em), '[]'::jsonb)
    FROM (SELECT * FROM pedidos_retirada WHERE decidido_em IS NULL AND mgb_sou_revisor() ORDER BY criado_em LIMIT 100) p;
$$;
--> statement-breakpoint
CREATE FUNCTION mgb_sem_acento(t text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public, pg_temp AS $$
  SELECT translate(lower(t), 'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn');
$$;
--> statement-breakpoint
-- Procura letras de qualquer igreja pelo título. O texto da letra não sai daqui.
CREATE FUNCTION mgb_procurar_letras(p_titulo text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT COALESCE(jsonb_agg(x.j), '[]'::jsonb) FROM (
    SELECT jsonb_build_object('versaoId', v.id, 'titulo', m.titulo, 'autores', m.autores, 'versao', v.nome, 'interprete', v.interprete,
             'igreja', i.nome, 'origem', l.origem, 'detalheOrigem', l.detalhe_origem) AS j
      FROM versao_letras l JOIN musica_versoes v ON v.id = l.versao_id JOIN musicas m ON m.id = v.musica_id JOIN igrejas i ON i.id = l.igreja_id
     WHERE l.retirada_em IS NULL AND mgb_sou_revisor() AND length(trim(p_titulo)) >= 2
       AND position(mgb_sem_acento(trim(p_titulo)) IN mgb_sem_acento(m.titulo)) > 0
     ORDER BY m.titulo, i.nome LIMIT 200) x;
$$;
--> statement-breakpoint
CREATE FUNCTION mgb_decidir_retirada(p_id uuid, p_versoes uuid[], p_motivo text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT mgb_sou_revisor() THEN RETURN false; END IF;
  UPDATE pedidos_retirada SET decidido_em = now(), decidido_por = mgb_usuario_atual(), decisao = p_motivo
   WHERE id = p_id AND decidido_em IS NULL;
  IF NOT FOUND THEN RETURN false; END IF;
  WITH tiradas AS (
    UPDATE versao_letras SET conteudo = NULL, retirada_em = now(), retirada_motivo = p_motivo
     WHERE versao_id = ANY (p_versoes) AND retirada_em IS NULL RETURNING versao_id, igreja_id)
  INSERT INTO auditoria (igreja_id, usuario_id, acao, entidade, entidade_id, depois, via)
  SELECT igreja_id, mgb_usuario_atual(), 'retirar', 'versao_letras', versao_id, jsonb_build_object('motivo', p_motivo), 'api' FROM tiradas;
  RETURN true;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION mgb_pedir_retirada(jsonb), mgb_pedidos_retirada(), mgb_sem_acento(text), mgb_procurar_letras(text), mgb_decidir_retirada(uuid, uuid[], text) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION mgb_pedir_retirada(jsonb), mgb_pedidos_retirada(), mgb_procurar_letras(text), mgb_decidir_retirada(uuid, uuid[], text) TO mgb_app;
