# Integração do Worker

Patch baseado em `backend-share-main (1).zip` de 22/10/2026. Não foi aplicado ao serviço publicado.

O patch acrescenta revogação individual de tokens HMAC no D1, rota de logout, datas civis em Brasília e proteção de permissão para futuras rotas `simulador`. A verificação de sessão rejeita tokens revogados em todas as rotas que chamam `portalSession`.

No repositório do backend:

1. Verifique a aplicação com `git apply --check /caminho/ajustes-worker.patch`. Se falhar, compare os trechos com a versão atual; não sobrescreva arquivos com uma versão antiga.
2. Aplique com `git apply /caminho/ajustes-worker.patch`.
3. Execute **antes de publicar o código** a migração `migrations/20261023_portal_sessoes_revogadas.sql` no D1 `SHARE_DB`, usando a configuração do seu Worker. O SQL também está nesta pasta. Sem a tabela, a validação falha de forma fechada e o login não funcionará nas rotas protegidas.
4. Copie `portal-logout-date.test.mjs` para a pasta `tests/` do backend e rode `node --import tsx --test tests/portal-logout-date.test.mjs`. Rode também os testes e a checagem de tipos do seu backend. Fixtures de D1 existentes precisam reconhecer a nova consulta de revogação.
5. Publique o Worker pelo processo habitual. Faça login, capture o Bearer somente em ambiente de teste, chame logout e confirme que reutilizá-lo em `me` resulta em 401.

O teste incluído exercita a rota real Hono com D1 simulado: um token funciona antes do logout e é rejeitado depois, enquanto outro token continua válido. Também verifica ausência de credencial e virada de data.

A revogação persiste um hash SHA-256, com expiração do token original. Entradas expiradas são removidas nos logouts seguintes. Tokens já emitidos continuam válidos até expirar ou serem revogados; é necessário um novo login no portal após a migração para cookie.

O endpoint de simulação ainda precisa ser implementado com as tarifas oficiais da empresa, conforme o contrato descrito em `AJUSTES.md`. Não foram criadas tarifas ou uma fórmula de negócio alternativa.
