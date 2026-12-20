-- Funções usadas pelas tabelas. Escrita à mão (drizzle-kit generate --custom).

-- UUID v7 (ordenado pelo tempo). O PostgreSQL 18 já traz uuidv7(); no 17 criamos a nossa.
CREATE OR REPLACE FUNCTION uuid_generate_v7() RETURNS uuid
LANGUAGE sql VOLATILE PARALLEL SAFE AS $$
  SELECT encode(
    set_bit(
      set_bit(
        overlay(uuid_send(gen_random_uuid())
                placing substring(int8send(floor(extract(epoch FROM clock_timestamp()) * 1000)::bigint) FROM 3)
                FROM 1 FOR 6),
        52, 1),
      53, 1),
    'hex')::uuid;
$$;
--> statement-breakpoint

-- Atualiza alterado_em em todo UPDATE.
CREATE OR REPLACE FUNCTION mgb_tocar_alterado_em() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.alterado_em := now();
  RETURN NEW;
END;
$$;
--> statement-breakpoint

-- Contexto do pedido, definido pela API com set_config(..., true) em cada transação.
CREATE OR REPLACE FUNCTION mgb_igreja_atual() RETURNS uuid
LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('app.igreja_id', true), '')::uuid $$;
--> statement-breakpoint

CREATE OR REPLACE FUNCTION mgb_usuario_atual() RETURNS uuid
LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('app.usuario_id', true), '')::uuid $$;
