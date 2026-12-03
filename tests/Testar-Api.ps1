#requires -Version 7.0
[CmdletBinding()]
param(
    [string]$BaseUrl = 'https://localhost:7155',
    [switch]$SkipCertificateCheck,
    [string]$AdminNome = $env:AK_TEST_ADMIN_NOME,
    [string]$AdminSenha = $env:AK_TEST_ADMIN_SENHA,
    [string]$OperadorNome = $env:AK_TEST_OPERADOR_NOME,
    [string]$OperadorSenha = $env:AK_TEST_OPERADOR_SENHA
)

$ErrorActionPreference = 'Stop'
$script:token = ''
$script:criados = [System.Collections.Generic.List[string]]::new()
$script:testes = 0
$script:etapa = 'Configuração'
$prefixo = 't' + [guid]::NewGuid().ToString('N').Substring(0, 10)

function Confirmar([bool]$Condicao, [string]$Nome) {
    $script:etapa = $Nome
    if (-not $Condicao) { throw "Falhou: $Nome" }
    $script:testes++
    Write-Host "OK $($script:testes): $Nome"
}

function Requisitar([string]$Metodo, [string]$Caminho, $Corpo = $null, [string]$Token = $script:token) {
    $opcoes = @{
        Uri = $BaseUrl.TrimEnd('/') + '/api/' + $Caminho
        Method = $Metodo
        SkipHttpErrorCheck = $true
        SkipCertificateCheck = [bool]$SkipCertificateCheck
        Headers = @{}
    }
    if ($Token) { $opcoes.Headers.Authorization = "Bearer $Token" }
    if ($null -ne $Corpo) {
        $opcoes.ContentType = 'application/json'
        $opcoes.Body = ConvertTo-Json -InputObject $Corpo -Depth 12 -Compress
    }
    $resposta = Invoke-WebRequest @opcoes
    $dados = $null
    if ($resposta.Content) {
        $texto = $resposta.Content
        if ($texto -is [byte[]]) { $texto = [Text.Encoding]::UTF8.GetString($texto) }
        $dados = ConvertFrom-Json -InputObject $texto
    }
    # Mesmo um POST que deveria falhar será limpo se a API criá-lo indevidamente.
    if ($Metodo -eq 'POST' -and $resposta.StatusCode -eq 201 -and $null -ne $dados.id) {
        $script:criados.Add("$Caminho/$($dados.id)")
    }
    return [pscustomobject]@{ Status = [int]$resposta.StatusCode; Dados = $dados }
}

function Esperar([string]$Metodo, [string]$Caminho, $Corpo, [int]$Status, [string]$Nome) {
    $script:etapa = $Nome
    $resultado = Requisitar $Metodo $Caminho $Corpo
    Confirmar ($resultado.Status -eq $Status) $Nome
    return $resultado.Dados
}

function NovoItem([int]$ProdutoId, [int]$Quantidade = 1) {
    return @{ produtoId = $ProdutoId; quantidade = $Quantidade; adicionais = @() }
}

function NovoProduto([string]$Sufixo, [int]$CategoriaId, [decimal]$Preco) {
    return @{ nome = "$prefixo-$Sufixo"; codigo = "$prefixo-$Sufixo"; categoriaId = $CategoriaId; preco = $Preco }
}

function ConferirValores($Pedido, [decimal]$Subtotal, [decimal]$Desconto, [decimal]$Total, [string]$Nome) {
    Confirmar ([decimal]$Pedido.subtotal -eq $Subtotal -and
        [decimal]$Pedido.valorDesconto -eq $Desconto -and [decimal]$Pedido.valorTotal -eq $Total) $Nome
}

$falhou = $false
try {
    if (-not $AdminNome -or -not $AdminSenha -or -not $OperadorNome -or -not $OperadorSenha) {
        throw 'Defina AK_TEST_ADMIN_NOME, AK_TEST_ADMIN_SENHA, AK_TEST_OPERADOR_NOME e AK_TEST_OPERADOR_SENHA.'
    }
    $invalido = Requisitar POST 'autenticacao/login' @{ nome = $prefixo; senha = [guid]::NewGuid().ToString() } ''
    Confirmar ($invalido.Status -eq 401) 'Login inválido retorna 401'
    $admin = Requisitar POST 'autenticacao/login' @{ nome = $AdminNome; senha = $AdminSenha } ''
    Confirmar ($admin.Status -eq 200 -and $admin.Dados.perfil -eq 'Administrador') 'Login administrador'
    $script:token = $admin.Dados.token
    $operador = Requisitar POST 'autenticacao/login' @{ nome = $OperadorNome; senha = $OperadorSenha } ''
    Confirmar ($operador.Status -eq 200 -and $operador.Dados.perfil -eq 'Operador') 'Login operador'
    Confirmar ((Requisitar GET 'categorias' $null '').Status -eq 401) 'Sem token retorna 401'
    Confirmar ((Requisitar GET 'categorias' $null 'token-invalido').Status -eq 401) 'Token inválido retorna 401'
    Confirmar ((Requisitar POST 'categorias' @{ nome = "$prefixo-proibida" } $operador.Dados.token).Status -eq 403) 'Operador não altera catálogo'

    # Fotos: conteúdo real, permissão, substituição, manutenção e remoção.
    $pngVermelho = 'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAFElEQVR4nGPcIiLCgA0wYRUdtBIAsdAA7FGwrcQAAAAASUVORK5CYII='
    $pngVerde = 'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAFElEQVR4nGMU2SLCgA0wYRUdtBIAsTAA7CDI6bYAAAAASUVORK5CYII='
    $categoriaFoto = Esperar POST 'categorias' @{ nome = "$prefixo-foto" } 201 'Criar categoria para teste de foto'
    foreach ($recurso in @('produtos', 'adicionais')) {
        $dtoFoto = @{ nome = "$prefixo-$recurso"; preco = 3.50; foto = $pngVermelho; alterarFoto = $true }
        if ($recurso -eq 'produtos') {
            $dtoFoto.codigo = "$prefixo-foto"
            $dtoFoto.categoriaId = $categoriaFoto.id
        }
        $registroFoto = Esperar POST $recurso $dtoFoto 201 "Criar $recurso com foto"
        $caminhoFoto = "$recurso/$($registroFoto.id)"
        $original = Esperar GET $caminhoFoto $null 200 "Consultar foto de $recurso"
        $bytes = [Convert]::FromBase64String($original.foto)
        Confirmar ($bytes.Length -gt 12 -and [Text.Encoding]::ASCII.GetString($bytes, 0, 4) -eq 'RIFF' -and [Text.Encoding]::ASCII.GetString($bytes, 8, 4) -eq 'WEBP') "Foto de $recurso recodificada em WebP"
        $dtoFoto.nome += '-editado'
        $dtoFoto.Remove('foto')
        $dtoFoto.Remove('alterarFoto')
        $null = Esperar PUT $caminhoFoto $dtoFoto 204 "Renomear $recurso sem foto no corpo"
        $mantida = Esperar GET $caminhoFoto $null 200 "Consultar foto mantida de $recurso"
        Confirmar ($mantida.foto -ceq $original.foto) "Renomear $recurso mantém a foto"
        $dtoFoto.alterarFoto = $true
        $dtoFoto.foto = $pngVerde
        Confirmar ((Requisitar PUT $caminhoFoto $dtoFoto $operador.Dados.token).Status -eq 403) "Operador não altera foto de $recurso"
        $null = Esperar PUT $caminhoFoto $dtoFoto 204 "Substituir foto de $recurso"
        $substituida = Esperar GET $caminhoFoto $null 200 "Consultar foto substituída"
        Confirmar ($substituida.foto -and $substituida.foto -cne $original.foto) "Foto de $recurso foi substituída"
        $dtoFoto.foto = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes('arquivo que não é imagem'))
        $null = Esperar PUT $caminhoFoto $dtoFoto 400 "Recusar arquivo inválido em $recurso"
        $aposFalha = Esperar GET $caminhoFoto $null 200 "Consultar registro após falha"
        Confirmar ($aposFalha.foto -ceq $substituida.foto) "Arquivo inválido não substitui foto"
        $dtoFoto.foto = $null
        $null = Esperar PUT $caminhoFoto $dtoFoto 204 "Remover foto de $recurso"
        $removida = Esperar GET $caminhoFoto $null 200 "Consultar registro sem foto"
        Confirmar ($null -eq $removida.foto -and $null -eq $removida.fotoOriginal) "Foto removida de $recurso"
    }

    $categoria = Esperar POST 'categorias' @{ nome = "$prefixo-categoria" } 201 'Criar categoria'
    $null = Esperar GET "categorias/$($categoria.id)" $null 200 'Consultar categoria por id'
    $null = Esperar PUT "categorias/$($categoria.id)" @{ nome = "$prefixo-editada" } 204 'Editar categoria'
    $categorias = Esperar GET 'categorias' $null 200 'Listar categorias'
    $ids = @{}
    foreach ($nome in @('Lanche', 'Bebida')) {
        $encontrada = @($categorias | Where-Object { $_.nome.Trim() -ieq $nome })
        Confirmar ($encontrada.Count -gt 0) "Categoria inicial $nome disponível"
        $ids[$nome] = $encontrada[0].id
        $null = Esperar DELETE "categorias/$($ids[$nome])" $null 409 "Proteger categoria $nome contra exclusão"
    }

    $lancheDto = NovoProduto 'lanche' $ids.Lanche 16
    $bebidaDto = NovoProduto 'bebida' $ids.Bebida 5
    $lanche = Esperar POST 'produtos' $lancheDto 201 'Criar lanche'
    $bebida = Esperar POST 'produtos' $bebidaDto 201 'Criar bebida'
    $produtoCrud = Esperar POST 'produtos' (NovoProduto 'crud' $categoria.id 1) 201 'Criar produto para CRUD'
    $null = Esperar GET "produtos/$($produtoCrud.id)" $null 200 'Consultar produto por id'
    $null = Esperar PUT "produtos/$($produtoCrud.id)" (NovoProduto 'crud' $categoria.id 2) 204 'Editar produto'
    $null = Esperar POST 'produtos' $lancheDto 409 'Código duplicado retorna 409'
    $null = Esperar POST 'produtos' (NovoProduto 'invalido' 2147483647 1) 400 'Categoria inexistente retorna 400'
    $null = Esperar DELETE "categorias/$($categoria.id)" $null 409 'Categoria referenciada retorna 409'
    $null = Esperar DELETE "produtos/$($produtoCrud.id)" $null 204 'Excluir produto'
    $null = Esperar DELETE "categorias/$($categoria.id)" $null 204 'Excluir categoria'

    $adicional = Esperar POST 'adicionais' @{ nome = "$prefixo-queijo"; preco = 1 } 201 'Criar adicional'
    $null = Esperar GET "adicionais/$($adicional.id)" $null 200 'Consultar adicional por id'
    $null = Esperar PUT "adicionais/$($adicional.id)" @{ nome = "$prefixo-queijo"; preco = 2 } 204 'Editar adicional'
    $tamanho = Esperar POST 'tamanhosbebida' @{ descricao = "$prefixo-grande"; acrescimo = 1 } 201 'Criar tamanho'
    $null = Esperar GET "tamanhosbebida/$($tamanho.id)" $null 200 'Consultar tamanho por id'
    $null = Esperar PUT "tamanhosbebida/$($tamanho.id)" @{ descricao = "$prefixo-grande"; acrescimo = 1.5 } 204 'Editar tamanho'

    $itemLanche = NovoItem $lanche.id 2
    $itemLanche.adicionais = @(@{ adicionalId = $adicional.id; quantidade = 3 })
    $itemBebida = NovoItem $bebida.id
    $itemBebida.tamanhoBebidaId = $tamanho.id
    $composicao = @{ itens = @($itemLanche, $itemBebida) }
    $criacao = Requisitar POST 'pedidos' $composicao $operador.Dados.token
    Confirmar ($criacao.Status -eq 201) 'Operador cria pedido composto'
    $pedido = $criacao.Dados
    Confirmar ((Requisitar GET "pedidos/$($pedido.id)" $null $operador.Dados.token).Status -eq 200) 'Operador consulta pedido'
    Confirmar ((Requisitar DELETE "pedidos/$($pedido.id)" $null $operador.Dados.token).Status -eq 403) 'Operador não exclui pedido'
    ConferirValores $pedido 44.5 4.45 40.05 'Cálculo de adicionais, tamanho e desconto'
    $null = Esperar DELETE "produtos/$($lanche.id)" $null 409 'Produto em pedido retorna 409'
    $null = Esperar DELETE "adicionais/$($adicional.id)" $null 409 'Adicional em pedido retorna 409'
    $null = Esperar DELETE "tamanhosbebida/$($tamanho.id)" $null 409 'Tamanho em pedido retorna 409'

    $lancheDto.preco = 20
    $null = Esperar PUT "produtos/$($lanche.id)" $lancheDto 204 'Alterar preço no catálogo'
    $bebidaDto.preco = 6
    $null = Esperar PUT "produtos/$($bebida.id)" $bebidaDto 204 'Alterar preço da bebida no catálogo'
    $null = Esperar PUT "adicionais/$($adicional.id)" @{ nome = "$prefixo-queijo"; preco = 3 } 204 'Alterar preço do adicional no catálogo'
    $null = Esperar PUT "tamanhosbebida/$($tamanho.id)" @{ descricao = "$prefixo-grande"; acrescimo = 2 } 204 'Alterar acréscimo do tamanho no catálogo'
    $historico = Esperar GET "pedidos/$($pedido.id)" $null 200 'Consultar histórico do pedido'
    $lancheHistorico = $historico.itens | Where-Object produtoId -EQ $lanche.id
    Confirmar ([decimal]$lancheHistorico.precoUnitario -eq 16) 'Pedido preserva preço histórico'
    ConferirValores $historico 44.5 4.45 40.05 'Pedido preserva totais históricos'
    Confirmar ((Requisitar PUT "pedidos/$($pedido.id)" $composicao $operador.Dados.token).Status -eq 204) 'Operador edita pedido e recalcula a composição'
    $atualizado = Esperar GET "pedidos/$($pedido.id)" $null 200 'Consultar pedido reprecificado'
    ConferirValores $atualizado 57 5.7 51.3 'Totais após reprecificação de todos os preços'
    $lancheAtualizado = $atualizado.itens | Where-Object produtoId -EQ $lanche.id
    $bebidaAtualizada = $atualizado.itens | Where-Object produtoId -EQ $bebida.id
    Confirmar ([decimal]$lancheAtualizado.precoUnitario -eq 20 -and
        [decimal]$lancheAtualizado.adicionais[0].precoUnitario -eq 3 -and
        [decimal]$bebidaAtualizada.precoUnitario -eq 6 -and
        [decimal]$bebidaAtualizada.acrescimoTamanho -eq 2) 'PUT reprecifica produtos, adicional e tamanho'

    $antes = @( (Esperar GET 'pedidos' $null 200 'Contar pedidos antes dos inválidos') ).Count
    $itemAdicionalNulo = NovoItem $lanche.id
    $itemAdicionalNulo.adicionais = @($null)
    $itemListaNula = NovoItem $lanche.id
    $itemListaNula.adicionais = $null
    $itemTamanhoInvalido = NovoItem $lanche.id
    $itemTamanhoInvalido.tamanhoBebidaId = $tamanho.id
    $itemBebidaAdicional = NovoItem $bebida.id
    $itemBebidaAdicional.adicionais = @(@{ adicionalId = $adicional.id; quantidade = 1 })
    $invalidos = @(
        @{ nome = 'Item nulo'; corpo = @{ itens = @($null) } },
        @{ nome = 'Adicional nulo'; corpo = @{ itens = @($itemAdicionalNulo) } },
        @{ nome = 'Lista de itens nula'; corpo = @{ itens = $null } },
        @{ nome = 'Lista de adicionais nula'; corpo = @{ itens = @($itemListaNula) } },
        @{ nome = 'Produto inexistente após item válido'; corpo = @{ itens = @((NovoItem $lanche.id), (NovoItem 2147483647)) } },
        @{ nome = 'Tamanho em lanche'; corpo = @{ itens = @($itemTamanhoInvalido) } },
        @{ nome = 'Adicional em bebida'; corpo = @{ itens = @($itemBebidaAdicional) } }
    )
    foreach ($caso in $invalidos) { $null = Esperar POST 'pedidos' $caso.corpo 400 "$($caso.nome) retorna 400" }
    $depois = @( (Esperar GET 'pedidos' $null 200 'Contar pedidos após os inválidos') ).Count
    Confirmar ($antes -eq $depois) 'Pedidos inválidos não persistem parcialmente'

    foreach ($limite in @(
        @{ preco = 30; desconto = 3; total = 27 },
        @{ preco = 29.99; desconto = 0; total = 29.99 },
        @{ preco = 30.05; desconto = 3.01; total = 27.04 }
    )) {
        $lancheDto.preco = $limite.preco
        $null = Esperar PUT "produtos/$($lanche.id)" $lancheDto 204 "Configurar preço $($limite.preco)"
        $limitePedido = Esperar POST 'pedidos' @{ itens = @((NovoItem $lanche.id)) } 201 "Criar pedido de $($limite.preco)"
        ConferirValores $limitePedido $limite.preco $limite.desconto $limite.total "Desconto e arredondamento em $($limite.preco)"
        $null = Esperar DELETE "pedidos/$($limitePedido.id)" $null 204 'Excluir pedido de limite'
    }
    $null = Esperar DELETE "pedidos/$($pedido.id)" $null 204 'Excluir pedido composto'
    $null = Esperar GET "pedidos/$($pedido.id)" $null 404 'Pedido excluído retorna 404'
    $null = Esperar DELETE "adicionais/$($adicional.id)" $null 204 'Excluir adicional após remover pedido e filhos'
    $null = Esperar DELETE "tamanhosbebida/$($tamanho.id)" $null 204 'Excluir tamanho após remover pedido e filhos'
    $null = Esperar DELETE "produtos/$($lanche.id)" $null 204 'Excluir lanche após remover pedido e filhos'
    $null = Esperar DELETE "produtos/$($bebida.id)" $null 204 'Excluir bebida após remover pedido e filhos'
}
catch {
    $falhou = $true
    Write-Host "FALHOU: $script:etapa"
}
finally {
    for ($indice = $script:criados.Count - 1; $indice -ge 0; $indice--) {
        try {
            $limpeza = Requisitar DELETE $script:criados[$indice]
            if ($limpeza.Status -notin @(204, 404)) { throw 'Limpeza incompleta.' }
        }
        catch {
            $falhou = $true
            Write-Host "FALHOU: limpeza de registro criado ($($script:criados[$indice]))"
        }
    }
    Write-Host "Testes aprovados: $script:testes"
}
if ($falhou) { throw 'A verificação da API falhou. Consulte os nomes dos testes acima.' }



