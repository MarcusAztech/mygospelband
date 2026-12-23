ALTER TABLE "conversa_mensagens" ADD COLUMN "editada_em" timestamp with time zone;--> statement-breakpoint
-- A política de UPDATE deixa a liderança apagar a mensagem dos outros; mudar o texto, só quem escreveu.
CREATE FUNCTION mgb_so_autor_edita() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW.texto IS DISTINCT FROM OLD.texto AND mgb_usuario_atual() IS NOT NULL AND OLD.autor_id IS DISTINCT FROM mgb_usuario_atual() THEN
    RAISE EXCEPTION 'só quem escreveu muda o texto da mensagem' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER so_autor_edita BEFORE UPDATE OF texto ON conversa_mensagens FOR EACH ROW EXECUTE FUNCTION mgb_so_autor_edita();
