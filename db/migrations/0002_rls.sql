-- Isolamento entre igrejas (RLS). Escrita à mão (drizzle-kit generate --custom).
-- Regra: toda tabela da igreja tem igreja_id e política; o usuário da API (mgb_app) não é dono
-- das tabelas e não tem BYPASSRLS, então não fura o RLS (ADR 0007 da revisão crítica).
-- Toda tabela nova precisa entrar aqui ou numa migração parecida: o teste de vazamento falha se faltar.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'mgb_app') THEN
    CREATE ROLE mgb_app NOLOGIN NOSUPERUSER NOBYPASSRLS;
  END IF;
END
$$;
--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO mgb_app;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO mgb_app;
--> statement-breakpoint
-- A auditoria só recebe linhas novas.
REVOKE UPDATE, DELETE ON auditoria FROM mgb_app;
--> statement-breakpoint

-- alterado_em em todas as tabelas.
DO $$
DECLARE t text;
BEGIN
  FOR t IN
    SELECT table_name FROM information_schema.columns
    WHERE table_schema = 'public' AND column_name = 'alterado_em'
  LOOP
    EXECUTE format('CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em()', t);
  END LOOP;
END
$$;
--> statement-breakpoint

-- Tabelas da igreja (igreja_id obrigatório): só a igreja do pedido lê e escreve.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'ministerios', 'bandas', 'membros', 'convites',
    'musicas_igreja',
    'cultos', 'escalas', 'indisponibilidades', 'repertorios', 'repertorio_itens',
    'sessoes_pratica', 'tentativas', 'contestacoes'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format(
      'CREATE POLICY igreja_isolada ON %I USING (igreja_id = mgb_igreja_atual()) WITH CHECK (igreja_id = mgb_igreja_atual())', t);
    EXECUTE format('CREATE INDEX %I ON %I (igreja_id)', t || '_igreja_id_idx', t);
  END LOOP;
END
$$;
--> statement-breakpoint

-- O usuário vê as próprias participações em todas as igrejas (para escolher em qual entrar).
CREATE POLICY proprias_participacoes ON membros FOR SELECT USING (usuario_id = mgb_usuario_atual());
--> statement-breakpoint

-- Igrejas: vê a do pedido e aquelas de que participa; altera só a do pedido. Criar e apagar, só pelo dono.
ALTER TABLE igrejas ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY ver_igreja ON igrejas FOR SELECT
  USING (id = mgb_igreja_atual() OR id IN (SELECT igreja_id FROM membros WHERE usuario_id = mgb_usuario_atual()));
--> statement-breakpoint
CREATE POLICY alterar_igreja ON igrejas FOR UPDATE USING (id = mgb_igreja_atual()) WITH CHECK (id = mgb_igreja_atual());
--> statement-breakpoint

-- Catálogo: "Nosso" e "Da comunidade" (sem igreja) todos leem; o app só escreve na própria igreja.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['musicas', 'arranjos']
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY ler_catalogo ON %I FOR SELECT USING (igreja_id IS NULL OR igreja_id = mgb_igreja_atual())', t);
    EXECUTE format('CREATE POLICY criar_na_igreja ON %I FOR INSERT WITH CHECK (igreja_id = mgb_igreja_atual())', t);
    EXECUTE format('CREATE POLICY alterar_na_igreja ON %I FOR UPDATE USING (igreja_id = mgb_igreja_atual()) WITH CHECK (igreja_id = mgb_igreja_atual())', t);
    EXECUTE format('CREATE POLICY apagar_na_igreja ON %I FOR DELETE USING (igreja_id = mgb_igreja_atual())', t);
    EXECUTE format('CREATE INDEX %I ON %I (igreja_id)', t || '_igreja_id_idx', t);
  END LOOP;
END
$$;
--> statement-breakpoint

-- Dados pessoais: cada um vê e altera os seus. Colegas da mesma igreja veem o cadastro básico.
ALTER TABLE usuarios ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY ver_usuario ON usuarios FOR SELECT
  USING (id = mgb_usuario_atual() OR id IN (SELECT usuario_id FROM membros WHERE igreja_id = mgb_igreja_atual()));
--> statement-breakpoint
CREATE POLICY alterar_usuario ON usuarios FOR UPDATE USING (id = mgb_usuario_atual()) WITH CHECK (id = mgb_usuario_atual());
--> statement-breakpoint
ALTER TABLE perfis_musicais ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY proprio_perfil ON perfis_musicais USING (usuario_id = mgb_usuario_atual()) WITH CHECK (usuario_id = mgb_usuario_atual());
--> statement-breakpoint
ALTER TABLE consentimentos ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY proprio_consentimento ON consentimentos FOR SELECT USING (menor_id = mgb_usuario_atual());
--> statement-breakpoint
ALTER TABLE tokens_api ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY proprios_tokens ON tokens_api USING (dono_id = mgb_usuario_atual()) WITH CHECK (dono_id = mgb_usuario_atual());
--> statement-breakpoint
-- Sessões: RLS sem política = ninguém do app acessa direto. O login usará funções próprias.
ALTER TABLE sessoes ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint

-- Auditoria: a igreja lê a sua; inserir vale para a igreja do pedido ou eventos sem igreja.
ALTER TABLE auditoria ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY ler_auditoria ON auditoria FOR SELECT USING (igreja_id = mgb_igreja_atual());
--> statement-breakpoint
CREATE POLICY registrar_auditoria ON auditoria FOR INSERT WITH CHECK (igreja_id IS NULL OR igreja_id = mgb_igreja_atual());
--> statement-breakpoint
CREATE INDEX auditoria_igreja_id_idx ON auditoria (igreja_id);
