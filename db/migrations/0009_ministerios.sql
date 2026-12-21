CREATE TABLE "igreja_instrumentos" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"igreja_id" uuid NOT NULL,
	"instrumento" "instrumento" NOT NULL,
	"nome" text NOT NULL,
	"quantidade" smallint DEFAULT 1 NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ministerio_membros" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"igreja_id" uuid NOT NULL,
	"ministerio_id" uuid NOT NULL,
	"membro_id" uuid NOT NULL,
	"instrumentos" "instrumento"[] DEFAULT '{}' NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "escalas" ALTER COLUMN "membro_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "usuarios" ADD COLUMN "avatar" text;--> statement-breakpoint
ALTER TABLE "ministerios" ADD COLUMN "descricao" text;--> statement-breakpoint
ALTER TABLE "ministerios" ADD COLUMN "local" text;--> statement-breakpoint
ALTER TABLE "ministerios" ADD COLUMN "encontros" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "ministerios" ADD COLUMN "tipo_banda" text;--> statement-breakpoint
ALTER TABLE "ministerios" ADD COLUMN "nivel" text;--> statement-breakpoint
ALTER TABLE "ministerios" ADD COLUMN "cor" text;--> statement-breakpoint
ALTER TABLE "cultos" ADD COLUMN "ministerio_id" uuid;--> statement-breakpoint
ALTER TABLE "escalas" ADD COLUMN "convidado_nome" text;--> statement-breakpoint
ALTER TABLE "escalas" ADD COLUMN "convidado_contato" text;--> statement-breakpoint
ALTER TABLE "igreja_instrumentos" ADD CONSTRAINT "igreja_instrumentos_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ministerio_membros" ADD CONSTRAINT "ministerio_membros_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ministerio_membros" ADD CONSTRAINT "ministerio_membros_ministerio_id_ministerios_id_fk" FOREIGN KEY ("ministerio_id") REFERENCES "public"."ministerios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ministerio_membros" ADD CONSTRAINT "ministerio_membros_membro_id_membros_id_fk" FOREIGN KEY ("membro_id") REFERENCES "public"."membros"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "ministerio_membros_unico" ON "ministerio_membros" USING btree ("ministerio_id","membro_id");--> statement-breakpoint
ALTER TABLE "cultos" ADD CONSTRAINT "cultos_ministerio_id_ministerios_id_fk" FOREIGN KEY ("ministerio_id") REFERENCES "public"."ministerios"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
-- Escrito à mão: isolamento por igreja, permissões, carimbo de alteração e regras de formato.
ALTER TABLE ministerio_membros ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY igreja_isolada ON ministerio_membros USING (igreja_id = mgb_igreja_atual()) WITH CHECK (igreja_id = mgb_igreja_atual());
--> statement-breakpoint
ALTER TABLE igreja_instrumentos ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY igreja_isolada ON igreja_instrumentos USING (igreja_id = mgb_igreja_atual()) WITH CHECK (igreja_id = mgb_igreja_atual());
--> statement-breakpoint
CREATE INDEX ministerio_membros_igreja_id_idx ON ministerio_membros (igreja_id);
--> statement-breakpoint
CREATE INDEX igreja_instrumentos_igreja_id_idx ON igreja_instrumentos (igreja_id);
--> statement-breakpoint
CREATE INDEX cultos_ministerio_id_idx ON cultos (ministerio_id);
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON ministerio_membros, igreja_instrumentos TO mgb_app;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON ministerio_membros FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON igreja_instrumentos FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
--> statement-breakpoint
-- Escala: ou é membro da igreja, ou é convidado de fora com nome.
ALTER TABLE escalas ADD CONSTRAINT escalas_membro_ou_convidado CHECK (membro_id IS NOT NULL OR length(trim(convidado_nome)) > 0);
--> statement-breakpoint
ALTER TABLE ministerios ADD CONSTRAINT ministerios_cor_hex CHECK (cor IS NULL OR cor ~ '^#[0-9A-F]{6}$');
--> statement-breakpoint
ALTER TABLE ministerios ADD CONSTRAINT ministerios_nivel CHECK (nivel IS NULL OR nivel IN ('iniciante', 'intermediario', 'avancado', 'misto'));
--> statement-breakpoint
-- Avatar em pixel art 16x16: "p1:" + paleta (até 8 cores) + ":" + 256 índices (0-7, "." = transparente).
-- (o Postgres não aceita repetição acima de 255, por isso o tamanho vai à parte)
ALTER TABLE usuarios ADD CONSTRAINT usuarios_avatar_formato CHECK (
  avatar IS NULL OR (avatar ~ '^p1:[0-9A-F]{6}(,[0-9A-F]{6}){0,7}:[0-7.]+$' AND length(split_part(avatar, ':', 3)) = 256));
--> statement-breakpoint
-- Quem já estava num ministério (membros.ministerio_id) passa a constar em ministerio_membros.
INSERT INTO ministerio_membros (igreja_id, ministerio_id, membro_id, instrumentos)
  SELECT igreja_id, ministerio_id, id, instrumentos FROM membros WHERE ministerio_id IS NOT NULL
  ON CONFLICT DO NOTHING;
--> statement-breakpoint
-- Daqui em diante, ao entrar na igreja (criar ou aceitar convite), a pessoa entra também no ministério.
CREATE FUNCTION mgb_membro_no_ministerio() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.ministerio_id IS NOT NULL THEN
    INSERT INTO ministerio_membros (igreja_id, ministerio_id, membro_id, instrumentos)
      VALUES (NEW.igreja_id, NEW.ministerio_id, NEW.id, NEW.instrumentos)
      ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER membro_no_ministerio AFTER INSERT OR UPDATE OF ministerio_id ON membros
  FOR EACH ROW EXECUTE FUNCTION mgb_membro_no_ministerio();
