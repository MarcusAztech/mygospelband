-- Escrito à mão. Fecha pontas das funções que rodam como dono (SECURITY DEFINER).
-- 1) Sem pg_temp no fim do search_path, uma tabela temporária com o mesmo nome seria lida no lugar da verdadeira.
ALTER FUNCTION mgb_tarefa_marcar(uuid, boolean) SET search_path = public, pg_temp;
--> statement-breakpoint
ALTER FUNCTION mgb_na_conversa(uuid) SET search_path = public, pg_temp;
--> statement-breakpoint
-- 2) O usuário da API não precisa criar tabela temporária.
DO $$ BEGIN EXECUTE format('REVOKE TEMPORARY ON DATABASE %I FROM PUBLIC', current_database()); END $$;
--> statement-breakpoint
-- 3) Só o usuário da API executa as funções que rodam como dono; antes, algumas aceitavam qualquer usuário do banco.
DO $$
DECLARE f regprocedure;
BEGIN
  FOR f IN SELECT p.oid::regprocedure FROM pg_proc p
            WHERE p.pronamespace = 'public'::regnamespace AND p.prosecdef AND p.proname LIKE 'mgb\_%'
              AND has_function_privilege('mgb_app', p.oid, 'EXECUTE')
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO mgb_app', f);
  END LOOP;
END $$;
