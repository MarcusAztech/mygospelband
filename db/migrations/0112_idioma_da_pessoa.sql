ALTER TABLE "usuarios" ADD COLUMN "idioma" text DEFAULT 'pt' NOT NULL;--> statement-breakpoint
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_idioma" CHECK ("usuarios"."idioma" in ('pt', 'es', 'en'));--> statement-breakpoint
-- O idioma de quem vai receber um aviso: quem envia não enxerga a linha das outras pessoas.
CREATE FUNCTION mgb_idiomas_de(p_usuarios uuid[])
RETURNS TABLE (usuario_id uuid, idioma text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT id, idioma FROM usuarios WHERE id = ANY (p_usuarios);
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION mgb_idiomas_de(uuid[]) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION mgb_idiomas_de(uuid[]) TO mgb_app;
