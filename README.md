# Pri Estética e Saúde

## Requisitos

- Node.js 18 ou superior
- MySQL 8 ou compatível com colunas geradas armazenadas

## Preparar o banco

1. No MySQL Workbench, crie o banco:

   ```sql
   CREATE DATABASE pri_estetica_saude CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

2. No PowerShell, na pasta do projeto, aplique `mysql-schema.sql` usando as credenciais do `.env`:

   ```powershell
   npm.cmd run db:setup
   ```

   O comando cria o banco indicado em `MYSQL_DATABASE` caso ainda não exista, cria as tabelas para pacientes, contas, sessões, serviços, horários e solicitações, e insere os serviços e horários iniciais. O usuário MySQL precisa ter permissão para criar o banco.

O arquivo `Pri_Estetica_Banco_Completo (1).sql` fornecido no projeto é SQLite. Não execute esse arquivo no MySQL; ele permanece inalterado.

## Configurar a aplicação

No PowerShell, na pasta do projeto:

```powershell
Copy-Item .env.example .env
```

Edite `.env` com o host, a porta, o usuário, a senha e o nome do banco MySQL. Não publique nem compartilhe esse arquivo. Em produção, configure `NODE_ENV=production` e sirva o site por HTTPS.

Para MySQL local, a busca da chave RSA é permitida somente em loopback. Para MySQL remoto, TLS é obrigatório e a validação do certificado permanece ativa; configure `MYSQL_SSL_CA` com o caminho do certificado CA quando o provedor exigir uma CA própria.

Instale e inicie a aplicação:

```powershell
npm.cmd install
npm.cmd run db:setup
npm.cmd start
```

Acesse `http://127.0.0.1:3000`. O endpoint `http://127.0.0.1:3000/api/health` retorna `database: connected` quando a API consegue consultar o MySQL.

## O que já está conectado

- Cadastro e login com senha armazenada em hash e sessão HttpOnly persistida no MySQL.
- Histórico de solicitações vinculado à conta quando a pessoa está autenticada.
- Consulta dos horários livres por data.
- Registro de solicitações de agendamento e bloqueio de horários já solicitados ou confirmados.

Solicitações ficam com status `solicitado`; a clínica precisa confirmar o atendimento. O site é servido pelo próprio Node, então os formulários devem ser acessados pela URL acima, não abrindo os HTML diretamente como arquivos locais.
