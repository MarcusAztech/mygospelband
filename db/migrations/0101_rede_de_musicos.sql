CREATE TABLE "rede_bloqueios" (
	"usuario_id" uuid NOT NULL,
	"bloqueado_id" uuid NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rede_bloqueios_usuario_id_bloqueado_id_pk" PRIMARY KEY("usuario_id","bloqueado_id")
);
--> statement-breakpoint
CREATE TABLE "rede_convites" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"de_id" uuid NOT NULL,
	"para_id" uuid NOT NULL,
	"igreja_id" uuid,
	"igreja_nome" text,
	"culto_id" uuid,
	"escala_id" uuid,
	"instrumento" "instrumento" NOT NULL,
	"quando" timestamp with time zone NOT NULL,
	"local" text NOT NULL,
	"detalhes" text DEFAULT '' NOT NULL,
	"valor_centavos" integer,
	"pede_veiculo" boolean DEFAULT false NOT NULL,
	"pede_instrumento" boolean DEFAULT false NOT NULL,
	"situacao" text DEFAULT 'aberto' NOT NULL,
	"vez_de" uuid,
	"motivo" text,
	"respondido_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rede_denuncias" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"denunciante_id" uuid,
	"sobre_id" uuid NOT NULL,
	"motivo" text NOT NULL,
	"texto" text DEFAULT '' NOT NULL,
	"perfil" text DEFAULT '' NOT NULL,
	"conversa" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"resolvida_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rede_mensagens" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"convite_id" uuid NOT NULL,
	"autor_id" uuid NOT NULL,
	"texto" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rede_perfis" (
	"usuario_id" uuid PRIMARY KEY NOT NULL,
	"visivel" boolean DEFAULT false NOT NULL,
	"sobre" text DEFAULT '' NOT NULL,
	"instrumentos" "instrumento"[] NOT NULL,
	"cidade_id" integer NOT NULL,
	"lat" real NOT NULL,
	"lon" real NOT NULL,
	"lugar_aproximado" boolean DEFAULT false NOT NULL,
	"raio_km" integer NOT NULL,
	"aceita" text NOT NULL,
	"cache_minimo_centavos" integer,
	"veiculo" boolean DEFAULT false NOT NULL,
	"instrumento_proprio" boolean DEFAULT false NOT NULL,
	"video" text,
	"whatsapp" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rede_suspensos" (
	"usuario_id" uuid PRIMARY KEY NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "rede_bloqueios" ADD CONSTRAINT "rede_bloqueios_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rede_bloqueios" ADD CONSTRAINT "rede_bloqueios_bloqueado_id_usuarios_id_fk" FOREIGN KEY ("bloqueado_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rede_convites" ADD CONSTRAINT "rede_convites_de_id_usuarios_id_fk" FOREIGN KEY ("de_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rede_convites" ADD CONSTRAINT "rede_convites_para_id_usuarios_id_fk" FOREIGN KEY ("para_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rede_convites" ADD CONSTRAINT "rede_convites_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rede_convites" ADD CONSTRAINT "rede_convites_culto_id_cultos_id_fk" FOREIGN KEY ("culto_id") REFERENCES "public"."cultos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rede_convites" ADD CONSTRAINT "rede_convites_escala_id_escalas_id_fk" FOREIGN KEY ("escala_id") REFERENCES "public"."escalas"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rede_denuncias" ADD CONSTRAINT "rede_denuncias_denunciante_id_usuarios_id_fk" FOREIGN KEY ("denunciante_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rede_denuncias" ADD CONSTRAINT "rede_denuncias_sobre_id_usuarios_id_fk" FOREIGN KEY ("sobre_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rede_mensagens" ADD CONSTRAINT "rede_mensagens_convite_id_rede_convites_id_fk" FOREIGN KEY ("convite_id") REFERENCES "public"."rede_convites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rede_mensagens" ADD CONSTRAINT "rede_mensagens_autor_id_usuarios_id_fk" FOREIGN KEY ("autor_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rede_perfis" ADD CONSTRAINT "rede_perfis_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rede_suspensos" ADD CONSTRAINT "rede_suspensos_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "rede_bloqueios_bloqueado_id_idx" ON "rede_bloqueios" USING btree ("bloqueado_id");--> statement-breakpoint
CREATE INDEX "rede_convites_de_id_idx" ON "rede_convites" USING btree ("de_id");--> statement-breakpoint
CREATE INDEX "rede_convites_para_id_idx" ON "rede_convites" USING btree ("para_id");--> statement-breakpoint
CREATE INDEX "rede_convites_igreja_id_idx" ON "rede_convites" USING btree ("igreja_id");--> statement-breakpoint
CREATE INDEX "rede_convites_culto_id_idx" ON "rede_convites" USING btree ("culto_id");--> statement-breakpoint
CREATE INDEX "rede_convites_escala_id_idx" ON "rede_convites" USING btree ("escala_id");--> statement-breakpoint
CREATE INDEX "rede_denuncias_denunciante_id_idx" ON "rede_denuncias" USING btree ("denunciante_id");--> statement-breakpoint
CREATE INDEX "rede_denuncias_sobre_id_idx" ON "rede_denuncias" USING btree ("sobre_id");--> statement-breakpoint
CREATE INDEX "rede_mensagens_convite_id_idx" ON "rede_mensagens" USING btree ("convite_id");--> statement-breakpoint
CREATE INDEX "rede_mensagens_autor_id_idx" ON "rede_mensagens" USING btree ("autor_id");--> statement-breakpoint
CREATE INDEX "rede_perfis_lugar_idx" ON "rede_perfis" USING btree ("lat","lon");--> statement-breakpoint
-- Escrito à mão. A rede liga pessoas de igrejas diferentes (ADR 0009): o RLS é por pessoa, e o que um estranho vê sai só das funções abaixo.
ALTER TABLE rede_perfis ADD CONSTRAINT rede_perfis_valores CHECK (
  aceita IN ('voluntario', 'cache', 'os_dois') AND raio_km BETWEEN 1 AND 200 AND char_length(sobre) <= 400
  AND cardinality(instrumentos) BETWEEN 1 AND 7 AND (cache_minimo_centavos IS NULL OR cache_minimo_centavos > 0));
--> statement-breakpoint
ALTER TABLE rede_convites ADD CONSTRAINT rede_convites_valores CHECK (
  situacao IN ('aberto', 'aceito', 'recusado', 'cancelado') AND de_id <> para_id AND (valor_centavos IS NULL OR valor_centavos > 0)
  AND (vez_de IS NULL OR vez_de IN (de_id, para_id)) AND ((situacao = 'aberto') = (vez_de IS NOT NULL)));
--> statement-breakpoint
ALTER TABLE rede_mensagens ADD CONSTRAINT rede_mensagens_tamanho CHECK (char_length(texto) BETWEEN 1 AND 1000);
--> statement-breakpoint
ALTER TABLE rede_bloqueios ADD CONSTRAINT rede_bloqueios_outro CHECK (usuario_id <> bloqueado_id);
--> statement-breakpoint
ALTER TABLE usuarios DROP CONSTRAINT usuarios_push_silenciados_validos;
--> statement-breakpoint
ALTER TABLE usuarios ADD CONSTRAINT usuarios_push_silenciados_validos
  CHECK (push_silenciados <@ ARRAY['escala', 'lideranca', 'conversa', 'estudo', 'rede']::text[]);
--> statement-breakpoint
-- Só para as outras funções: a API não pode perguntar a idade de outra pessoa.
CREATE FUNCTION mgb_rede_situacao_de(p_usuario uuid) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT CASE WHEN EXISTS (SELECT 1 FROM rede_suspensos s WHERE s.usuario_id = u.id) THEN 'suspenso'
              WHEN u.nascimento IS NULL THEN 'falta_idade'
              WHEN u.nascimento > (now() AT TIME ZONE 'America/Sao_Paulo')::date - interval '18 years' THEN 'menor'
              ELSE 'liberado' END
    FROM usuarios u WHERE u.id = p_usuario
$$;
--> statement-breakpoint
CREATE FUNCTION mgb_rede_situacao() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$ SELECT mgb_rede_situacao_de(mgb_usuario_atual()) $$;
--> statement-breakpoint
-- Um bloqueou o outro, em qualquer sentido.
CREATE FUNCTION mgb_rede_bloqueio_com(p_outro uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM rede_bloqueios b WHERE (b.usuario_id = mgb_usuario_atual() AND b.bloqueado_id = p_outro)
    OR (b.usuario_id = p_outro AND b.bloqueado_id = mgb_usuario_atual()))
$$;
--> statement-breakpoint
CREATE FUNCTION mgb_rede_convidavel(p_outro uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT p_outro <> mgb_usuario_atual() AND NOT mgb_rede_bloqueio_com(p_outro) AND mgb_rede_situacao_de(p_outro) = 'liberado'
    AND EXISTS (SELECT 1 FROM rede_perfis p WHERE p.usuario_id = p_outro AND p.visivel)
$$;
--> statement-breakpoint
-- Busca por perto. Nunca devolve lugar, contato nem idade; a API encurta o nome e troca a distância por uma faixa.
CREATE FUNCTION mgb_rede_buscar(p_lat double precision, p_lon double precision, p_raio integer, p_instrumento instrumento, p_aceita text,
  p_cache_maximo integer, p_veiculo boolean, p_instrumento_proprio boolean, p_quando timestamptz, p_limite integer, p_pular integer)
RETURNS TABLE (usuario_id uuid, nome text, avatar text, sobre text, instrumentos text[], cidade_id integer, km double precision, aceita text,
  cache_minimo_centavos integer, veiculo boolean, instrumento_proprio boolean, video text, convite_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT x.usuario_id, u.nome, u.avatar, x.sobre, x.instrumentos::text[], x.cidade_id, x.km, x.aceita, x.cache_minimo_centavos, x.veiculo, x.instrumento_proprio, x.video,
      (SELECT c.id FROM rede_convites c WHERE c.de_id = mgb_usuario_atual() AND c.para_id = x.usuario_id AND c.situacao IN ('aberto', 'aceito') AND c.quando > now()
        ORDER BY c.quando LIMIT 1)
    FROM (SELECT p.*, 12742 * asin(least(1, sqrt(power(sin(radians(p.lat - p_lat) / 2), 2)
              + cos(radians(p_lat)) * cos(radians(p.lat)) * power(sin(radians(p.lon - p_lon) / 2), 2)))) AS km
            FROM rede_perfis p
           WHERE p.visivel AND p.usuario_id <> mgb_usuario_atual() AND p.lat BETWEEN p_lat - p_raio / 110.0 AND p_lat + p_raio / 110.0) x
    JOIN usuarios u ON u.id = x.usuario_id
   WHERE mgb_rede_situacao() = 'liberado' AND x.km <= least(p_raio, x.raio_km)
     AND (p_instrumento IS NULL OR p_instrumento = ANY (x.instrumentos))
     AND (p_aceita IS NULL OR x.aceita IN (p_aceita, 'os_dois'))
     AND (p_cache_maximo IS NULL OR coalesce(x.cache_minimo_centavos, 0) <= p_cache_maximo)
     AND (NOT coalesce(p_veiculo, false) OR x.veiculo) AND (NOT coalesce(p_instrumento_proprio, false) OR x.instrumento_proprio)
     AND mgb_rede_situacao_de(x.usuario_id) = 'liberado' AND NOT mgb_rede_bloqueio_com(x.usuario_id)
     AND (p_quando IS NULL OR NOT EXISTS (SELECT 1 FROM rede_convites c WHERE c.para_id = x.usuario_id AND c.situacao = 'aceito'
       AND c.quando BETWEEN p_quando - interval '4 hours' AND p_quando + interval '4 hours'))
   ORDER BY x.km, x.usuario_id LIMIT least(p_limite, 50) OFFSET p_pular
$$;
--> statement-breakpoint
-- A outra pessoa de cada convite meu. O WhatsApp só sai depois do aceite, e some se um bloquear o outro.
CREATE FUNCTION mgb_rede_pessoas() RETURNS TABLE (convite_id uuid, usuario_id uuid, nome text, avatar text, whatsapp text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT c.id, u.id, u.nome, u.avatar, CASE WHEN c.situacao = 'aceito' AND NOT mgb_rede_bloqueio_com(u.id) THEN p.whatsapp END
    FROM rede_convites c JOIN usuarios u ON u.id = CASE WHEN c.de_id = mgb_usuario_atual() THEN c.para_id ELSE c.de_id END
    LEFT JOIN rede_perfis p ON p.usuario_id = u.id
   WHERE mgb_usuario_atual() IN (c.de_id, c.para_id)
$$;
--> statement-breakpoint
-- Só dá para bloquear quem eu vi: na busca ou num convite.
CREATE FUNCTION mgb_rede_existe(p_outro uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM rede_perfis p WHERE p.usuario_id = p_outro AND p.visivel)
    OR EXISTS (SELECT 1 FROM rede_convites c WHERE p_outro IN (c.de_id, c.para_id) AND mgb_usuario_atual() IN (c.de_id, c.para_id))
    OR EXISTS (SELECT 1 FROM rede_bloqueios b WHERE b.usuario_id = mgb_usuario_atual() AND b.bloqueado_id = p_outro)
$$;
--> statement-breakpoint
-- Nome e contato de quem vai tocar, para a escala da igreja, depois do aceite.
CREATE FUNCTION mgb_rede_convidado(p_convite uuid) RETURNS TABLE (nome text, whatsapp text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT u.nome, p.whatsapp FROM rede_convites c JOIN usuarios u ON u.id = c.para_id LEFT JOIN rede_perfis p ON p.usuario_id = u.id
   WHERE c.id = p_convite AND c.situacao = 'aceito' AND mgb_usuario_atual() IN (c.de_id, c.para_id)
$$;
--> statement-breakpoint
CREATE FUNCTION mgb_rede_meus_bloqueados() RETURNS TABLE (usuario_id uuid, nome text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT u.id, u.nome FROM rede_bloqueios b JOIN usuarios u ON u.id = b.bloqueado_id WHERE b.usuario_id = mgb_usuario_atual() ORDER BY b.criado_em DESC
$$;
--> statement-breakpoint
-- A liderança cancelou o encontro (p_culto) ou tirou o convidado da escala (p_escala). Devolve quem precisa saber.
CREATE FUNCTION mgb_rede_cancelar(p_culto uuid, p_escala uuid) RETURNS TABLE (convite_id uuid, para_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT coalesce(mgb_na_lideranca(), false) THEN RETURN; END IF;
  -- Sai da escala antes de o encontro ir para a lixeira: se ele voltar, a pessoa precisa ser chamada de novo.
  DELETE FROM escalas e USING rede_convites c WHERE p_culto IS NOT NULL AND c.culto_id = p_culto AND e.id = c.escala_id
    AND c.igreja_id = mgb_igreja_atual() AND e.igreja_id = mgb_igreja_atual() AND c.quando > now();
  RETURN QUERY UPDATE rede_convites c SET situacao = 'cancelado', vez_de = NULL, respondido_em = now(), motivo = 'A igreja mudou os planos.'
    WHERE c.igreja_id = mgb_igreja_atual() AND c.situacao IN ('aberto', 'aceito') AND c.quando > now() AND (c.culto_id = p_culto OR c.escala_id = p_escala)
    RETURNING c.id, c.para_id;
END $$;
--> statement-breakpoint
CREATE FUNCTION mgb_rede_mudar(p_culto uuid, p_quando timestamptz, p_local text) RETURNS TABLE (convite_id uuid, para_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT coalesce(mgb_na_lideranca(), false) THEN RETURN; END IF;
  RETURN QUERY UPDATE rede_convites c SET quando = p_quando, local = coalesce(p_local, c.local)
    WHERE c.igreja_id = mgb_igreja_atual() AND c.culto_id = p_culto AND c.situacao IN ('aberto', 'aceito')
    RETURNING c.id, c.para_id;
END $$;
--> statement-breakpoint
-- Quem excluiu a conta não deixa nome nem contato na escala da igreja.
CREATE FUNCTION mgb_rede_convite_apagado() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF OLD.escala_id IS NULL OR EXISTS (SELECT 1 FROM usuarios u WHERE u.id = OLD.para_id) THEN RETURN NULL; END IF;
  DELETE FROM escalas e WHERE e.id = OLD.escala_id AND OLD.quando > now();
  UPDATE escalas e SET convidado_nome = 'Músico convidado', convidado_contato = NULL WHERE e.id = OLD.escala_id;
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER convite_apagado AFTER DELETE ON rede_convites FOR EACH ROW EXECUTE FUNCTION mgb_rede_convite_apagado();
--> statement-breakpoint
-- Guarda a denúncia com o que a pessoa escreveu e devolve os revisores a avisar. Nulo = não dá para denunciar esta conta.
CREATE FUNCTION mgb_rede_denunciar(p_sobre uuid, p_convite uuid, p_motivo text, p_texto text) RETURNS uuid[]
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
  ELSIF NOT EXISTS (SELECT 1 FROM rede_perfis p WHERE p.usuario_id = p_sobre AND p.visivel) THEN RETURN NULL;
  END IF;
  INSERT INTO rede_denuncias (denunciante_id, sobre_id, motivo, texto, perfil, conversa)
    VALUES (v_eu, p_sobre, p_motivo, left(p_texto, 500), coalesce((SELECT p.sobre FROM rede_perfis p WHERE p.usuario_id = p_sobre), ''), v_conversa);
  RETURN ARRAY(SELECT r.usuario_id FROM revisores r);
END $$;
--> statement-breakpoint
-- Denúncias sem resposta e contas suspensas (para poder voltar atrás). Só para revisores; não diz quem denunciou.
CREATE FUNCTION mgb_rede_fila() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT CASE WHEN mgb_sou_revisor() THEN coalesce((SELECT jsonb_agg(f.x ORDER BY f.em) FROM (
    SELECT d.criado_em AS em, jsonb_build_object('id', d.id, 'sobre', jsonb_build_object('usuarioId', u.id, 'nome', u.nome), 'motivo', d.motivo, 'texto', d.texto,
        'perfil', d.perfil, 'conversa', d.conversa, 'suspenso', s.usuario_id IS NOT NULL,
        'denunciantes', (SELECT count(DISTINCT o.denunciante_id) FROM rede_denuncias o WHERE o.sobre_id = d.sobre_id), 'criadoEm', d.criado_em) AS x
      FROM rede_denuncias d JOIN usuarios u ON u.id = d.sobre_id LEFT JOIN rede_suspensos s ON s.usuario_id = d.sobre_id
     WHERE d.resolvida_em IS NULL OR (s.usuario_id IS NOT NULL AND d.id = (SELECT o.id FROM rede_denuncias o WHERE o.sobre_id = d.sobre_id ORDER BY o.id DESC LIMIT 1))
     ORDER BY d.criado_em LIMIT 200) f), '[]') END
$$;
--> statement-breakpoint
-- Suspender tira da rede e cancela os convites em aberto; não suspender fecha a denúncia e, se for o caso, devolve a conta à rede.
CREATE FUNCTION mgb_rede_decidir(p_denuncia uuid, p_suspender boolean) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_sobre uuid;
BEGIN
  IF NOT coalesce(mgb_sou_revisor(), false) THEN RETURN false; END IF;
  SELECT d.sobre_id INTO v_sobre FROM rede_denuncias d WHERE d.id = p_denuncia;
  IF v_sobre IS NULL THEN RETURN false; END IF;
  IF p_suspender THEN
    INSERT INTO rede_suspensos (usuario_id) VALUES (v_sobre) ON CONFLICT DO NOTHING;
    UPDATE rede_perfis SET visivel = false WHERE usuario_id = v_sobre;
    UPDATE rede_convites SET situacao = 'cancelado', vez_de = NULL, respondido_em = now() WHERE situacao = 'aberto' AND v_sobre IN (de_id, para_id);
  ELSE
    DELETE FROM rede_suspensos WHERE usuario_id = v_sobre;
  END IF;
  UPDATE rede_denuncias SET resolvida_em = now() WHERE sobre_id = v_sobre AND resolvida_em IS NULL AND (p_suspender OR id = p_denuncia);
  RETURN true;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION mgb_rede_situacao_de(uuid), mgb_rede_situacao(), mgb_rede_bloqueio_com(uuid), mgb_rede_convidavel(uuid),
  mgb_rede_buscar(double precision, double precision, integer, instrumento, text, integer, boolean, boolean, timestamptz, integer, integer),
  mgb_rede_pessoas(), mgb_rede_existe(uuid), mgb_rede_convidado(uuid), mgb_rede_meus_bloqueados(), mgb_rede_cancelar(uuid, uuid), mgb_rede_mudar(uuid, timestamptz, text), mgb_rede_convite_apagado(),
  mgb_rede_denunciar(uuid, uuid, text, text), mgb_rede_fila(), mgb_rede_decidir(uuid, boolean) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION mgb_rede_situacao(), mgb_rede_bloqueio_com(uuid), mgb_rede_convidavel(uuid),
  mgb_rede_buscar(double precision, double precision, integer, instrumento, text, integer, boolean, boolean, timestamptz, integer, integer),
  mgb_rede_pessoas(), mgb_rede_existe(uuid), mgb_rede_convidado(uuid), mgb_rede_meus_bloqueados(), mgb_rede_cancelar(uuid, uuid), mgb_rede_mudar(uuid, timestamptz, text),
  mgb_rede_denunciar(uuid, uuid, text, text), mgb_rede_fila(), mgb_rede_decidir(uuid, boolean) TO mgb_app;
--> statement-breakpoint
ALTER TABLE rede_perfis ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY meu_perfil ON rede_perfis USING (usuario_id = mgb_usuario_atual())
  WITH CHECK (usuario_id = mgb_usuario_atual() AND mgb_rede_situacao() = 'liberado');
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON rede_perfis TO mgb_app;
--> statement-breakpoint
ALTER TABLE rede_convites ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY ler_convite ON rede_convites FOR SELECT USING (mgb_usuario_atual() IN (de_id, para_id));
--> statement-breakpoint
CREATE POLICY convidar ON rede_convites FOR INSERT
  WITH CHECK (de_id = mgb_usuario_atual() AND situacao = 'aberto' AND vez_de = para_id AND escala_id IS NULL
    AND mgb_rede_situacao() = 'liberado' AND mgb_rede_convidavel(para_id)
    AND (igreja_id IS NULL OR (igreja_id = mgb_igreja_atual() AND mgb_na_lideranca())));
--> statement-breakpoint
CREATE POLICY responder_convite ON rede_convites FOR UPDATE
  USING (mgb_usuario_atual() IN (de_id, para_id)) WITH CHECK (mgb_usuario_atual() IN (de_id, para_id));
--> statement-breakpoint
GRANT SELECT, INSERT ON rede_convites TO mgb_app;
--> statement-breakpoint
-- Quem, onde e quando não mudam por aqui.
GRANT UPDATE (valor_centavos, situacao, vez_de, motivo, respondido_em, escala_id, alterado_em) ON rede_convites TO mgb_app;
--> statement-breakpoint
ALTER TABLE rede_mensagens ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY ler_mensagem ON rede_mensagens FOR SELECT
  USING (EXISTS (SELECT 1 FROM rede_convites c WHERE c.id = convite_id AND mgb_usuario_atual() IN (c.de_id, c.para_id)));
--> statement-breakpoint
CREATE POLICY mandar_mensagem ON rede_mensagens FOR INSERT
  WITH CHECK (autor_id = mgb_usuario_atual() AND mgb_rede_situacao() = 'liberado' AND EXISTS (SELECT 1 FROM rede_convites c WHERE c.id = convite_id
    AND mgb_usuario_atual() IN (c.de_id, c.para_id) AND c.situacao IN ('aberto', 'aceito')
    AND NOT mgb_rede_bloqueio_com(CASE WHEN c.de_id = mgb_usuario_atual() THEN c.para_id ELSE c.de_id END)));
--> statement-breakpoint
GRANT SELECT, INSERT ON rede_mensagens TO mgb_app;
--> statement-breakpoint
ALTER TABLE rede_bloqueios ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY meus_bloqueios ON rede_bloqueios USING (usuario_id = mgb_usuario_atual()) WITH CHECK (usuario_id = mgb_usuario_atual());
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON rede_bloqueios TO mgb_app;
--> statement-breakpoint
-- Fechadas: sem política e sem permissão, só as funções acessam.
ALTER TABLE rede_denuncias ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE rede_suspensos ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON rede_denuncias, rede_suspensos FROM mgb_app;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON rede_perfis FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON rede_convites FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON rede_denuncias FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
