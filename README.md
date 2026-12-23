# sistema-techfix

## Desenvolvimento

Instale as dependências e inicie a API e o Vite em terminais separados:

```bash
npm install
npm run server
npm run dev
```

Abra `http://localhost:5173`. A API usa `http://localhost:3000` e, sem `DATABASE_URL`, persiste os dados no servidor em `data/techfix.json`, que não deve ser versionado.

## Produção

```bash
npm run build
npm start
```

O servidor serve o build, exige sessão em cookie `HttpOnly`, aplica expiração e limite de tentativas, armazena apenas hash `scrypt` das senhas e valida as operações no backend. Cada cadastro cria uma conta isolada; usuários criados dentro de uma conta compartilham os dados dessa conta. Publique atrás de HTTPS para habilitar o atributo `Secure` do cookie e o HSTS.

## Chat com IA

O assistente flutuante conversa sobre clientes, atendimentos, agenda e financeiro da conta autenticada. Para usar localmente, adicione estas variáveis ao `.env` na raiz do projeto:

```env
AI_API_KEY=sua-chave-da-nvidia
AI_API_URL=https://integrate.api.nvidia.com/v1/chat/completions
AI_MODEL=nvidia/nemotron-3.5-lightning-30b-a3b
AI_TIMEOUT_MS=45000
```

O servidor carrega `.env` ao iniciar com `npm run dev` ou `npm run server`. `AI_TIMEOUT_MS` controla o tempo máximo em milissegundos (1.000–55.000; padrão 45.000). O arquivo `.env` não é enviado ao Git. Na Vercel, configure essas variáveis em **Settings → Environment Variables**. A função da API permite até 60 segundos para que o provedor possa atingir o timeout configurado. Para responder, o servidor envia à NVIDIA um resumo dos dados da conta, sem telefone, e-mail, endereço ou notas privadas. O assistente apenas responde; não altera registros nem envia mensagens. Você pode selecionar um cliente para abrir a última resposta no WhatsApp e confirmar o envio manualmente.

## Vercel

Importe este repositório na Vercel. O arquivo `vercel.json` publica o build Vite e encaminha `/api/*` para a função em `api/index.mjs`. Configure `NODE_ENV=production` e `DATABASE_URL` nas variáveis do projeto.

Com `DATABASE_URL`, o sistema cria automaticamente as tabelas `techfix_state` e `techfix_sessions` na primeira inicialização e adiciona a coluna `account_id` às tabelas de usuários, clientes e atendimentos existentes. Dados anteriores são associados à primeira conta já cadastrada; a migração não remove os registros. Credenciais, clientes, atendimentos e auditoria ficam separados por conta no servidor Supabase.
