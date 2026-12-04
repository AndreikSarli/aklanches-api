# Melhoria do frontend

A branch `melhoria-front` parte de `a5e4a6d`. O login usa a identidade visual do AK Lanches. O histórico de pedidos permite busca por nome ou número e ordenação por data ou valor. A comanda aceita nome opcional, até 10 lanches, 10 bebidas e 3 unidades de cada adicional.

## Fotos do catálogo

Produtos e adicionais recebem duas propriedades opcionais: `foto` (WebP binário, serializado como base64 no JSON) e `fotoOriginal` (chave das imagens já distribuídas). A migration preserva as fotos conhecidas e o inicializador atribui as chaves para novos bancos. As fotos enviadas ficam no MySQL como BLOB, junto ao cadastro; assim a gravação, substituição e exclusão são transacionais e não geram arquivos órfãos. Não há upload público nem gravação no wwwroot.

O administrador pode selecionar JPG, PNG ou WebP de até 5 MB. O navegador prepara uma prévia; a API valida o conteúdo, formato, dimensões e recodifica em WebP de até 640 px e 512 KiB, usando SkiaSharp 3.119.4. Imagens de múltiplos quadros são recusadas no servidor. Os endpoints existentes continuam protegidos. Na atualização, omitir a foto mantém a anterior, enviar `alterarFoto: true, foto: null` remove, e enviar base64 substitui. A chave da imagem original não é alterável pelo cliente. Para catálogos pequenos, incluir os bytes otimizados na resposta evita uma segunda requisição por foto; caso o catálogo cresça, convém separar as imagens em endpoints próprios com cache.

## Validação antes da integração

1. Fazer backup e usar um banco de testes separado, nunca o banco da entrega.
2. Configurar a connection string e JWT via user-secrets para esse banco.
3. Executar `dotnet restore`, `dotnet tool restore`, `dotnet build -c Release`.
4. Executar `dotnet ef migrations has-pending-model-changes --project AkLanches.Api` e `dotnet ef database update --project AkLanches.Api`.
5. Inicializar usuários/cardápio se o banco for novo. Rodar a API e executar `tests/Testar-Api.ps1` com credenciais de teste.
6. Conferir login, os dois perfis, cadastro e troca/remoção de fotos, persistência após reiniciar a API, comanda, desconto e proteção de exclusão. Testar migração sobre uma cópia de banco antigo e verificar que preços, pedidos e fotos originais foram mantidos.
7. Conferir o layout atual do frontend nas larguras 320, 393, 768, 820, 1024 e 1440 px, incluindo formulários, navegação, listas longas e teclado virtual.

A reversão da migration de fotos descarta as imagens cadastradas. Faça backup antes de reverter. Em Gestão, o botão **Gerar PDF** abre a impressão do relatório do dia. Escolha **Salvar como PDF** no navegador.
