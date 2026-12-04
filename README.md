# AK Lanches API

Sistema de gerenciamento de lanchonete com produtos, categorias, adicionais, tamanhos de bebida e pedidos.

## Tecnologias

C#, ASP.NET Core 10, Entity Framework Core 9, Pomelo/MySQL 8, JWT, Swagger e HTML/CSS/JavaScript.

## Destaques técnicos

- API REST com ASP.NET Core e documentação interativa Swagger.
- Controllers para endpoints HTTP, DTOs para contratos de entrada e saída, Services para regras de negócio e Repositories para persistência.
- Entity Framework Core com MySQL e migrations.
- Autenticação JWT e autorização por perfil de operador e administrador.
- Cálculo de pedidos no servidor e script de testes HTTP para ambiente de desenvolvimento.

Projeto acadêmico do Ford Enter, desenvolvido na formação back-end. Complementa meus projetos front-end com prática de contratos HTTP, persistência e regras de negócio. A revisão de portfólio não incluiu uma nova execução do script de testes.

## Abordagem da Sprint

A Sprint 3 continua o sistema de pedidos em C# da Sprint 1 e a modelagem MySQL da Sprint 2. A API usa Controllers, DTOs, Services e Repositories. A interface fica no mesmo projeto, em `wwwroot`.

Os preços são calculados no servidor e registrados no pedido. Pedidos a partir de R$ 30,00 recebem 10% de desconto, arredondado para centavos. Editar um pedido recalcula todos os itens com os preços atuais; alterar o catálogo não muda pedidos anteriores. Excluir um pedido remove seus itens e adicionais. Cadastros usados em vendas não podem ser excluídos.

O operador consulta, registra e edita pedidos. Apenas o administrador pode excluir pedidos e gerenciar o catálogo. Recarregar a mesma aba mantém a sessão e a comanda em andamento. Use **Sair** ao encerrar o atendimento.

O nome do cliente é opcional e aparece na comanda e no histórico. Em Pedidos, é possível buscar pelo nome ou número e ordenar por data ou valor. Em Gestão, selecione a data e use **Gerar PDF** para abrir a impressão do relatório diário. Escolha **Salvar como PDF** no navegador. O relatório traz total vendido, pedidos registrados, ticket médio e até três produtos mais vendidos.

## Execução

Requisitos: SDK .NET 10, MySQL 8 e PowerShell 7 para os testes HTTP. Execute os comandos na raiz do repositório.

Em computadores institucionais, se a execução em Downloads retornar acesso negado, tente mover o projeto para Documentos.

```powershell
dotnet restore AkLanches.Api
dotnet tool restore
dotnet user-secrets set "ConnectionStrings:AkLanches" "Server=localhost;Port=3306;Database=ak_lanches_sprint3;User=SEU_USUARIO;Password=SUA_SENHA" --project AkLanches.Api
dotnet user-secrets set "Jwt:Chave" "SUA_CHAVE_ALEATORIA_COM_PELO_MENOS_32_BYTES" --project AkLanches.Api
dotnet user-secrets set "UsuarioInicial:Nome" "SEU_LOGIN" --project AkLanches.Api
dotnet user-secrets set "UsuarioInicial:Senha" "SUA_SENHA_FORTE_COM_12_A_256_CARACTERES" --project AkLanches.Api
```

Use um banco novo e um usuário MySQL com permissão para criá-lo e aplicar as migrations. Não aplique a migration inicial no banco antigo `ak_lanches` e não importe o backup sobre o banco novo.

```powershell
dotnet ef database update --project AkLanches.Api
dotnet run --project AkLanches.Api --launch-profile http -- --inicializar-usuarios --inicializar-cardapio
dotnet dev-certs https --trust
dotnet run --project AkLanches.Api --launch-profile https
```

Acesse [a interface](https://localhost:7155) ou [o Swagger](https://localhost:7155/swagger). Para teste local sem certificado, rode `dotnet run --project AkLanches.Api --launch-profile http` e acesse [a porta 5087](http://localhost:5087). No Swagger, o login é público. Execute `POST /api/autenticacao/login` e cole o token no botão **Authorize**.

O comando `--inicializar-cardapio` prepara seis lanches, seis bebidas, quatro adicionais e três tamanhos em um banco novo. Pode ser repetido sem duplicar ou substituir os cadastros existentes. As categorias `Lanche` e `Bebida` identificam as regras de adicionais e tamanhos. Cada comanda aceita até 10 lanches, 10 bebidas e 3 unidades de cada adicional. Lanche e Bebida são categorias essenciais. Ao criar outra categoria, a opção Essencial impede sua exclusão enquanto estiver marcada. A view `vw_produtos_vendidos` consulta produtos e preços registrados nas vendas.

Para criar também um operador, configure `OperadorInicial:Nome` e `OperadorInicial:Senha` pelos mesmos comandos de User Secrets e execute novamente `--inicializar-usuarios`. Alterar a senha inicial nos User Secrets não redefine a senha de um usuário já cadastrado. Depois da criação, remova as senhas iniciais dos User Secrets com `dotnet user-secrets remove "UsuarioInicial:Senha" --project AkLanches.Api` e o equivalente para `OperadorInicial:Senha`.

Com a API em execução, informe os dois logins nas variáveis `AK_TEST_ADMIN_NOME`, `AK_TEST_ADMIN_SENHA`, `AK_TEST_OPERADOR_NOME` e `AK_TEST_OPERADOR_SENHA` e rode:

```powershell
./tests/Testar-Api.ps1 -BaseUrl https://localhost:7155
```

O script testa os endpoints e limpa somente os registros que criou. Use um banco de desenvolvimento sem outros acessos durante o teste.
