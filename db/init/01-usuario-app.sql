-- Usuário que a API usa. Não é dono das tabelas, não é superusuário e não fura o RLS.
-- Em produção, troque a senha por uma forte guardada fora do repositório.
CREATE ROLE mgb_app LOGIN PASSWORD 'mgb_app' NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;
GRANT CONNECT ON DATABASE mygospelband TO mgb_app;
