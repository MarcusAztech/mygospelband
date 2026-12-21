CREATE TYPE "public"."situacao_publicacao" AS ENUM('publicada', 'retirada');--> statement-breakpoint
CREATE TYPE "public"."tipo_autorizacao" AS ENUM('composicao_propria', 'autor', 'editora', 'dominio_publico');--> statement-breakpoint
CREATE TABLE "denuncias" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"musica_id" uuid NOT NULL,
	"usuario_id" uuid,
	"motivo" text NOT NULL,
	"resolvida_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "publicacoes" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"igreja_id" uuid,
	"usuario_id" uuid,
	"musica_id" uuid,
	"musica_publica_id" uuid,
	"dados" jsonb NOT NULL,
	"tipo" "tipo_autorizacao" NOT NULL,
	"autorizado_por" text NOT NULL,
	"comprovacao" text NOT NULL,
	"situacao" "situacao_publicacao" DEFAULT 'publicada' NOT NULL,
	"motivo" text,
	"revisada_por" uuid,
	"revisada_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "revisores" (
	"usuario_id" uuid PRIMARY KEY NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "musica_versoes" ALTER COLUMN "igreja_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "musicas" ADD COLUMN "retirada_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "denuncias" ADD CONSTRAINT "denuncias_musica_id_musicas_id_fk" FOREIGN KEY ("musica_id") REFERENCES "public"."musicas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "denuncias" ADD CONSTRAINT "denuncias_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "publicacoes" ADD CONSTRAINT "publicacoes_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "publicacoes" ADD CONSTRAINT "publicacoes_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "publicacoes" ADD CONSTRAINT "publicacoes_musica_id_musicas_id_fk" FOREIGN KEY ("musica_id") REFERENCES "public"."musicas"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "publicacoes" ADD CONSTRAINT "publicacoes_musica_publica_id_musicas_id_fk" FOREIGN KEY ("musica_publica_id") REFERENCES "public"."musicas"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "publicacoes" ADD CONSTRAINT "publicacoes_revisada_por_usuarios_id_fk" FOREIGN KEY ("revisada_por") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "revisores" ADD CONSTRAINT "revisores_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "denuncias_aberta" ON "denuncias" USING btree ("musica_id","usuario_id") WHERE "denuncias"."resolvida_em" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "publicacoes_ativa" ON "publicacoes" USING btree ("musica_id") WHERE "publicacoes"."situacao" = 'publicada';--> statement-breakpoint
-- Daqui para baixo, escrito à mão.
-- O usuário da API continua sem poder escrever no catálogo público. As únicas portas são as funções
-- abaixo (SECURITY DEFINER), e cada uma confere quem está no contexto (app.usuario_id e app.igreja_id).

-- Versão de referência (sem igreja): todos leem, ninguém altera pelo app.
CREATE POLICY ler_referencia ON musica_versoes FOR SELECT USING (igreja_id IS NULL);
--> statement-breakpoint
ALTER TABLE publicacoes ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY ver_publicacoes ON publicacoes FOR SELECT USING (igreja_id = mgb_igreja_atual());
--> statement-breakpoint
GRANT SELECT ON publicacoes TO mgb_app;
--> statement-breakpoint
CREATE INDEX publicacoes_igreja_id_idx ON publicacoes (igreja_id);
--> statement-breakpoint
CREATE INDEX publicacoes_musica_publica_id_idx ON publicacoes (musica_publica_id);
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON publicacoes FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
--> statement-breakpoint
-- Denúncias e revisores: RLS sem política e sem GRANT, só as funções acessam.
ALTER TABLE denuncias ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON denuncias FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
--> statement-breakpoint
ALTER TABLE revisores ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON revisores FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
--> statement-breakpoint
REVOKE ALL ON denuncias, revisores FROM mgb_app;
--> statement-breakpoint

CREATE FUNCTION mgb_sou_revisor() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM revisores WHERE usuario_id = mgb_usuario_atual());
$$;
--> statement-breakpoint

-- Uso interno (sem GRANT): tira a cópia pública das listas e apaga a versão de referência, com os links.
CREATE FUNCTION mgb_tirar_do_catalogo(p_musica uuid) RETURNS void
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  DELETE FROM musica_versoes WHERE musica_id = p_musica AND igreja_id IS NULL;
  UPDATE musicas SET retirada_em = now() WHERE id = p_musica AND igreja_id IS NULL AND retirada_em IS NULL;
END;
$$;
--> statement-breakpoint

-- A liderança publica uma música da própria igreja, na hora, dizendo quem autorizou.
-- Devolve o id da publicação, ou nulo se não pode ou se já está publicada.
CREATE FUNCTION mgb_publicar_musica(p_musica uuid, p_dados jsonb, p_tipo tipo_autorizacao, p_por text, p_comprovacao text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_id uuid;
  v_publica uuid;
  d jsonb := p_dados;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM membros WHERE igreja_id = mgb_igreja_atual() AND usuario_id = mgb_usuario_atual()
                 AND papel IN ('lider', 'admin'))
     OR NOT EXISTS (SELECT 1 FROM musicas WHERE id = p_musica AND igreja_id = mgb_igreja_atual()) THEN
    RETURN NULL;
  END IF;
  INSERT INTO publicacoes (igreja_id, usuario_id, musica_id, dados, tipo, autorizado_por, comprovacao)
  VALUES (mgb_igreja_atual(), mgb_usuario_atual(), p_musica, p_dados, p_tipo, p_por, p_comprovacao)
  ON CONFLICT DO NOTHING RETURNING id INTO v_id;
  IF v_id IS NULL THEN RETURN NULL; END IF;
  INSERT INTO musicas (camada, titulo, autores, tom_original, bpm, temas, origem_declarada, licenca)
  VALUES ('comunidade', d->>'titulo', ARRAY(SELECT jsonb_array_elements_text(d->'autores')), d->>'tomOriginal', (d->>'bpm')::int,
          ARRAY(SELECT jsonb_array_elements_text(d->'temas')), 'Autorizada por ' || p_por, p_tipo::text)
  RETURNING id INTO v_publica;
  UPDATE publicacoes SET musica_publica_id = v_publica WHERE id = v_id;
  IF jsonb_typeof(d->'versao') = 'object' THEN
    d := d->'versao';
    INSERT INTO musica_versoes (musica_id, nome, interprete, tom, bpm, compasso, duracao_segundos, links, mapa, principal)
    VALUES (v_publica, d->>'nome', d->>'interprete', d->>'tom', (d->>'bpm')::int, d->>'compasso', (d->>'duracaoSegundos')::int,
            d->'links', d->'mapa', true);
  END IF;
  RETURN v_id;
END;
$$;
--> statement-breakpoint

-- A liderança retira o que a própria igreja publicou.
CREATE FUNCTION mgb_retirar_publicacao(p_id uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v publicacoes%ROWTYPE;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM membros WHERE igreja_id = mgb_igreja_atual() AND usuario_id = mgb_usuario_atual()
                 AND papel IN ('lider', 'admin')) THEN
    RETURN false;
  END IF;
  UPDATE publicacoes SET situacao = 'retirada', motivo = 'Retirada pela igreja'
   WHERE id = p_id AND igreja_id = mgb_igreja_atual() AND situacao = 'publicada'
  RETURNING * INTO v;
  IF NOT FOUND THEN RETURN false; END IF;
  IF v.musica_publica_id IS NOT NULL THEN PERFORM mgb_tirar_do_catalogo(v.musica_publica_id); END IF;
  RETURN true;
END;
$$;
--> statement-breakpoint

-- Qualquer conta avisa um problema numa música da comunidade. Repetir o aviso não duplica.
CREATE FUNCTION mgb_denunciar_musica(p_musica uuid, p_motivo text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF mgb_usuario_atual() IS NULL OR NOT EXISTS (
    SELECT 1 FROM musicas WHERE id = p_musica AND camada = 'comunidade' AND igreja_id IS NULL AND retirada_em IS NULL) THEN
    RETURN false;
  END IF;
  INSERT INTO denuncias (musica_id, usuario_id, motivo) VALUES (p_musica, mgb_usuario_atual(), p_motivo) ON CONFLICT DO NOTHING;
  RETURN true;
END;
$$;
--> statement-breakpoint

-- Avisos que esperam decisão, dos mais antigos aos mais novos. Vazio para quem não é revisor.
CREATE FUNCTION mgb_fila_revisao() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT jsonb_build_object(
    'denuncias', COALESCE((SELECT jsonb_agg(x.j ORDER BY x.criado_em) FROM (
      SELECT d.criado_em, jsonb_build_object('id', d.id, 'musicaId', d.musica_id, 'titulo', m.titulo, 'motivo', d.motivo,
          'criadaEm', d.criado_em, 'autorizadoPor', p.autorizado_por, 'comprovacao', p.comprovacao,
          'igreja', i.nome, 'enviadaPor', u.nome) AS j
        FROM denuncias d JOIN musicas m ON m.id = d.musica_id LEFT JOIN publicacoes p ON p.musica_publica_id = m.id
        LEFT JOIN igrejas i ON i.id = p.igreja_id LEFT JOIN usuarios u ON u.id = p.usuario_id
       WHERE d.resolvida_em IS NULL AND mgb_sou_revisor() ORDER BY d.criado_em LIMIT 100) x), '[]'::jsonb));
$$;
--> statement-breakpoint

-- Retirar resolve todos os avisos abertos da mesma música; manter resolve só este.
CREATE FUNCTION mgb_decidir_denuncia(p_id uuid, p_retirar boolean) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_musica uuid;
BEGIN
  IF NOT mgb_sou_revisor() THEN RETURN false; END IF;
  UPDATE denuncias SET resolvida_em = now() WHERE id = p_id AND resolvida_em IS NULL RETURNING musica_id INTO v_musica;
  IF NOT FOUND THEN RETURN false; END IF;
  IF p_retirar THEN
    PERFORM mgb_tirar_do_catalogo(v_musica);
    UPDATE denuncias SET resolvida_em = now() WHERE musica_id = v_musica AND resolvida_em IS NULL;
    UPDATE publicacoes SET situacao = 'retirada', motivo = 'Retirada pela revisão depois de um aviso',
           revisada_por = mgb_usuario_atual(), revisada_em = now()
     WHERE musica_publica_id = v_musica AND situacao = 'publicada';
  END IF;
  INSERT INTO auditoria (igreja_id, usuario_id, acao, entidade, entidade_id, depois, via)
  VALUES (NULL, mgb_usuario_atual(), CASE WHEN p_retirar THEN 'retirar' ELSE 'manter' END, 'musicas', v_musica,
          jsonb_build_object('denuncia', p_id), 'api');
  RETURN true;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION mgb_sou_revisor(), mgb_publicar_musica(uuid, jsonb, tipo_autorizacao, text, text), mgb_tirar_do_catalogo(uuid), mgb_retirar_publicacao(uuid), mgb_denunciar_musica(uuid, text),
  mgb_fila_revisao(), mgb_decidir_denuncia(uuid, boolean) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION mgb_sou_revisor(), mgb_publicar_musica(uuid, jsonb, tipo_autorizacao, text, text), mgb_retirar_publicacao(uuid), mgb_denunciar_musica(uuid, text),
  mgb_fila_revisao(), mgb_decidir_denuncia(uuid, boolean) TO mgb_app;
