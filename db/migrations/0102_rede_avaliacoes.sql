CREATE TABLE "rede_avaliacoes" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"convite_id" uuid NOT NULL,
	"autor_id" uuid NOT NULL,
	"sobre_id" uuid NOT NULL,
	"nota" integer NOT NULL,
	"texto" text DEFAULT '' NOT NULL,
	"resposta" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rede_avaliacoes_uma_por_pessoa" UNIQUE("convite_id","autor_id")
);
--> statement-breakpoint
ALTER TABLE "rede_avaliacoes" ADD CONSTRAINT "rede_avaliacoes_convite_id_rede_convites_id_fk" FOREIGN KEY ("convite_id") REFERENCES "public"."rede_convites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rede_avaliacoes" ADD CONSTRAINT "rede_avaliacoes_autor_id_usuarios_id_fk" FOREIGN KEY ("autor_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rede_avaliacoes" ADD CONSTRAINT "rede_avaliacoes_sobre_id_usuarios_id_fk" FOREIGN KEY ("sobre_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "rede_avaliacoes_autor_id_idx" ON "rede_avaliacoes" USING btree ("autor_id");--> statement-breakpoint
CREATE INDEX "rede_avaliacoes_sobre_id_idx" ON "rede_avaliacoes" USING btree ("sobre_id");--> statement-breakpoint
-- Escrito à mão. Tabela fechada: uma avaliação só aparece quando as duas pessoas avaliaram ou o prazo acabou, e quem decide isso são as funções abaixo (ADR 0010).
ALTER TABLE rede_avaliacoes ADD CONSTRAINT rede_avaliacoes_valores CHECK (nota BETWEEN 1 AND 5 AND autor_id <> sobre_id
  AND char_length(texto) <= 400 AND (resposta IS NULL OR char_length(resposta) BETWEEN 1 AND 400));
--> statement-breakpoint
ALTER TABLE rede_avaliacoes ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON rede_avaliacoes FROM mgb_app;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON rede_avaliacoes FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
--> statement-breakpoint
-- Só depois disso uma pessoa lê o que a outra escreveu: ninguém dá a nota em troca da nota.
CREATE FUNCTION mgb_rede_revelada(p_convite uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT c.quando + interval '14 days' < now() OR (SELECT count(*) FROM rede_avaliacoes a WHERE a.convite_id = c.id) = 2
    FROM rede_convites c WHERE c.id = p_convite
$$;
--> statement-breakpoint
-- Média pública, a partir de 3 pessoas diferentes; de cada uma vale só a última nota. Como músico, ou como quem convida (a igreja, se o convite foi por ela).
CREATE FUNCTION mgb_rede_reputacao(p_usuario uuid, p_igreja uuid, p_como_musico boolean) RETURNS TABLE (media real, pessoas integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT round(avg(n.nota), 1)::real, count(*)::integer FROM (
    SELECT DISTINCT ON (a.autor_id) a.nota FROM rede_avaliacoes a JOIN rede_convites c ON c.id = a.convite_id
     WHERE CASE WHEN p_como_musico THEN a.sobre_id = p_usuario AND c.para_id = p_usuario
                WHEN p_igreja IS NOT NULL THEN c.igreja_id = p_igreja AND a.sobre_id = c.de_id
                ELSE a.sobre_id = p_usuario AND c.de_id = p_usuario AND c.igreja_nome IS NULL END
       AND mgb_rede_revelada(c.id) AND NOT EXISTS (SELECT 1 FROM rede_suspensos s WHERE s.usuario_id = a.autor_id)
     ORDER BY a.autor_id, a.id DESC) n
  HAVING count(*) >= 3
$$;
--> statement-breakpoint
-- As avaliações dos meus convites que eu já posso ler. O texto de quem foi bloqueado, ou me bloqueou, não aparece.
CREATE FUNCTION mgb_rede_minhas_avaliacoes() RETURNS TABLE (convite_id uuid, minha boolean, nota integer, texto text, resposta text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT a.convite_id, a.autor_id = mgb_usuario_atual(), a.nota,
      CASE WHEN a.autor_id = mgb_usuario_atual() OR NOT mgb_rede_bloqueio_com(a.autor_id) THEN a.texto ELSE '' END,
      CASE WHEN a.sobre_id = mgb_usuario_atual() OR NOT mgb_rede_bloqueio_com(a.sobre_id) THEN a.resposta END
    FROM rede_avaliacoes a
   WHERE a.autor_id = mgb_usuario_atual() OR (a.sobre_id = mgb_usuario_atual() AND mgb_rede_revelada(a.convite_id))
$$;
--> statement-breakpoint
-- Uma por pessoa em cada convite aceito, de 2 horas a 14 dias depois do horário de tocar. Não dá para trocar depois.
CREATE FUNCTION mgb_rede_avaliar(p_convite uuid, p_nota integer, p_texto text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_eu uuid := mgb_usuario_atual();
  c rede_convites%ROWTYPE;
BEGIN
  SELECT * INTO c FROM rede_convites x WHERE x.id = p_convite AND v_eu IN (x.de_id, x.para_id) FOR UPDATE;
  IF NOT FOUND THEN RETURN 'nao_encontrado'; END IF;
  IF mgb_rede_situacao() <> 'liberado' THEN RETURN 'sem_acesso'; END IF;
  IF c.situacao <> 'aceito' OR c.quando + interval '2 hours' > now() THEN RETURN 'cedo'; END IF;
  IF c.quando + interval '14 days' < now() THEN RETURN 'prazo'; END IF;
  INSERT INTO rede_avaliacoes (convite_id, autor_id, sobre_id, nota, texto)
    VALUES (c.id, v_eu, CASE WHEN c.de_id = v_eu THEN c.para_id ELSE c.de_id END, p_nota, p_texto) ON CONFLICT DO NOTHING;
  RETURN CASE WHEN FOUND THEN 'ok' ELSE 'ja_avaliou' END;
END $$;
--> statement-breakpoint
-- Quem foi avaliado responde uma vez, depois de poder ler.
CREATE FUNCTION mgb_rede_responder_avaliacao(p_convite uuid, p_texto text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF mgb_rede_situacao() <> 'liberado' THEN RETURN 'sem_acesso'; END IF;
  UPDATE rede_avaliacoes a SET resposta = p_texto WHERE a.convite_id = p_convite AND a.sobre_id = mgb_usuario_atual() AND a.resposta IS NULL AND mgb_rede_revelada(p_convite);
  RETURN CASE WHEN FOUND THEN 'ok' ELSE 'nao_encontrado' END;
END $$;
--> statement-breakpoint
-- Os textos: a própria pessoa lê tudo o que recebeu; quem cuida de uma igreja lê o que outros disseram de um músico que está na busca. Nulo = não pode ler.
CREATE FUNCTION mgb_rede_avaliacoes_de(p_usuario uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT CASE WHEN p_usuario = mgb_usuario_atual() OR (mgb_rede_situacao() = 'liberado' AND mgb_rede_convidavel(p_usuario)
      AND EXISTS (SELECT 1 FROM membros m WHERE m.usuario_id = mgb_usuario_atual() AND m.papel IN ('lider', 'admin')))
    THEN coalesce((SELECT jsonb_agg(f.x) FROM (
      SELECT jsonb_build_object('nota', a.nota, 'texto', CASE WHEN mgb_rede_bloqueio_com(a.autor_id) THEN '' ELSE a.texto END, 'resposta', a.resposta,
          'comoMusico', c.para_id = p_usuario, 'igreja', CASE WHEN c.para_id = p_usuario THEN c.igreja_nome END, 'quando', c.quando) AS x
        FROM rede_avaliacoes a JOIN rede_convites c ON c.id = a.convite_id
       WHERE a.sobre_id = p_usuario AND (c.para_id = p_usuario OR p_usuario = mgb_usuario_atual()) AND mgb_rede_revelada(c.id)
         AND NOT EXISTS (SELECT 1 FROM rede_suspensos s WHERE s.usuario_id = a.autor_id)
       ORDER BY c.quando DESC LIMIT 30) f), '[]') END
$$;
--> statement-breakpoint
-- Encontro que já passou não muda de data no convite: senão o prazo de avaliar abria de novo.
CREATE OR REPLACE FUNCTION mgb_rede_mudar(p_culto uuid, p_quando timestamptz, p_local text) RETURNS TABLE (convite_id uuid, para_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT coalesce(mgb_na_lideranca(), false) THEN RETURN; END IF;
  RETURN QUERY UPDATE rede_convites c SET quando = p_quando, local = coalesce(p_local, c.local)
    WHERE c.igreja_id = mgb_igreja_atual() AND c.culto_id = p_culto AND c.situacao IN ('aberto', 'aceito') AND c.quando > now()
    RETURNING c.id, c.para_id;
END $$;
--> statement-breakpoint
-- Igual à da 0101, e a avaliação que a pessoa denunciada escreveu vai junto da conversa.
CREATE OR REPLACE FUNCTION mgb_rede_denunciar(p_sobre uuid, p_convite uuid, p_motivo text, p_texto text) RETURNS uuid[]
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_eu uuid := mgb_usuario_atual();
  v_conversa jsonb := '[]';
BEGIN
  IF v_eu IS NULL OR p_sobre = v_eu THEN RETURN NULL; END IF;
  IF p_convite IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM rede_convites c WHERE c.id = p_convite AND v_eu IN (c.de_id, c.para_id) AND p_sobre IN (c.de_id, c.para_id)) THEN RETURN NULL; END IF;
    SELECT coalesce(jsonb_agg(jsonb_build_object('doDenunciado', m.autor_id = p_sobre, 'texto', m.texto) ORDER BY m.id), '[]') INTO v_conversa
      FROM (SELECT * FROM rede_mensagens r WHERE r.convite_id = p_convite ORDER BY r.id DESC LIMIT 30) m;
    -- O recado do convite conta como a primeira mensagem, quando existe.
    SELECT CASE WHEN c.detalhes = '' THEN v_conversa ELSE jsonb_build_array(jsonb_build_object('doDenunciado', c.de_id = p_sobre, 'texto', c.detalhes)) || v_conversa END INTO v_conversa
      FROM rede_convites c WHERE c.id = p_convite;
    IF mgb_rede_revelada(p_convite) THEN
      SELECT v_conversa || coalesce(jsonb_agg(jsonb_build_object('doDenunciado', true, 'texto', t.texto)), '[]') INTO v_conversa FROM (
        SELECT 'Avaliação, nota ' || a.nota || ': ' || a.texto AS texto FROM rede_avaliacoes a WHERE a.convite_id = p_convite AND a.autor_id = p_sobre
        UNION ALL SELECT 'Resposta à avaliação: ' || a.resposta FROM rede_avaliacoes a WHERE a.convite_id = p_convite AND a.sobre_id = p_sobre AND a.resposta IS NOT NULL) t;
    END IF;
  ELSIF NOT EXISTS (SELECT 1 FROM rede_perfis p WHERE p.usuario_id = p_sobre AND p.visivel) THEN RETURN NULL;
  END IF;
  INSERT INTO rede_denuncias (denunciante_id, sobre_id, motivo, texto, perfil, conversa)
    VALUES (v_eu, p_sobre, p_motivo, left(p_texto, 500), coalesce((SELECT p.sobre FROM rede_perfis p WHERE p.usuario_id = p_sobre), ''), v_conversa);
  RETURN ARRAY(SELECT r.usuario_id FROM revisores r);
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION mgb_rede_revelada(uuid), mgb_rede_reputacao(uuid, uuid, boolean), mgb_rede_minhas_avaliacoes(), mgb_rede_avaliar(uuid, integer, text),
  mgb_rede_responder_avaliacao(uuid, text), mgb_rede_avaliacoes_de(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION mgb_rede_reputacao(uuid, uuid, boolean), mgb_rede_minhas_avaliacoes(), mgb_rede_avaliar(uuid, integer, text),
  mgb_rede_responder_avaliacao(uuid, text), mgb_rede_avaliacoes_de(uuid) TO mgb_app;
