CREATE TABLE "resumos_semanais" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"igreja_id" uuid NOT NULL,
	"usuario_id" uuid NOT NULL,
	"semana" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "resumos_semanais_unico" UNIQUE("igreja_id","usuario_id","semana")
);
--> statement-breakpoint
ALTER TABLE "resumos_semanais" ADD CONSTRAINT "resumos_semanais_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resumos_semanais" ADD CONSTRAINT "resumos_semanais_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- Escrito à mão: resumos_semanais fica fechada ao usuário da API (RLS sem política); só a função abaixo mexe.
ALTER TABLE resumos_semanais ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE resumos_semanais ADD CONSTRAINT resumos_semanais_semana_formato CHECK (semana ~ '^\d{4}-\d{2}-\d{2}$');
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON resumos_semanais FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
--> statement-breakpoint
CREATE INDEX resumos_semanais_usuario_id_idx ON resumos_semanais (usuario_id);
--> statement-breakpoint
-- Reserva o resumo da semana para cada pessoa da liderança que aceita e-mail, numa igreja com encontro
-- nos próximos 7 dias, uma vez por semana. Devolve para quem mandar.
CREATE FUNCTION mgb_resumo_reservar(p_semana text, p_limite integer)
RETURNS TABLE (igreja_id uuid, igreja text, usuario_id uuid, email text, nome text)
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  WITH novos AS (
    INSERT INTO resumos_semanais (igreja_id, usuario_id, semana)
    SELECT m.igreja_id, u.id, p_semana
      FROM membros m JOIN usuarios u ON u.id = m.usuario_id
     WHERE m.papel IN ('lider', 'admin') AND u.avisos_email
       AND EXISTS (SELECT 1 FROM cultos c WHERE c.igreja_id = m.igreja_id AND c.data > now() AND c.data < now() + interval '7 days')
       AND NOT EXISTS (SELECT 1 FROM resumos_semanais r WHERE r.igreja_id = m.igreja_id AND r.usuario_id = u.id AND r.semana = p_semana)
     LIMIT p_limite
    ON CONFLICT ON CONSTRAINT resumos_semanais_unico DO NOTHING
    RETURNING resumos_semanais.igreja_id, resumos_semanais.usuario_id
  )
  SELECT n.igreja_id, i.nome, u.id, u.email, u.nome
    FROM novos n JOIN igrejas i ON i.id = n.igreja_id JOIN usuarios u ON u.id = n.usuario_id;
$$;
