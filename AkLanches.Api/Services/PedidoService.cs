using AkLanches.Api.DTOs;
using AkLanches.Api.Exceptions;
using AkLanches.Api.Models;
using AkLanches.Api.Repositories;

namespace AkLanches.Api.Services
{
    public class PedidoService
    {
        private const int LimitePorCategoria = 10;
        private const int LimitePorAdicional = 3;
        private readonly PedidoRepository _pedidoRepository;

        public PedidoService(PedidoRepository pedidoRepository)
        {
            _pedidoRepository = pedidoRepository;
        }

        public async Task<List<PedidoRespostaDTO>> ListarAsync()
        {
            var pedidos = await _pedidoRepository.ListarAsync();
            return pedidos.Select(Mapear).ToList();
        }

        public async Task<PedidoRespostaDTO?> BuscarPorIdAsync(int id)
        {
            var pedido = await _pedidoRepository.BuscarPorIdAsync(id);
            return pedido == null ? null : Mapear(pedido);
        }

        public async Task<PedidoRespostaDTO> CadastrarAsync(PedidoCadastroDTO dto)
        {
            var agora = DateTime.UtcNow;
            // O datetime original do MySQL registra segundos, sem frações.
            var dataPedido = new DateTime(agora.Ticks - agora.Ticks % TimeSpan.TicksPerSecond, DateTimeKind.Utc);
            var pedido = new Pedido
            {
                DataPedido = dataPedido,
                NomeCliente = NormalizarNomeCliente(dto.NomeCliente),
                Itens = await MontarItensAsync(dto)
            };
            CalculadoraPedido.Calcular(pedido);
            await _pedidoRepository.CadastrarAsync(pedido);
            return Mapear(pedido);
        }

        public async Task<bool> AtualizarAsync(int id, PedidoCadastroDTO dto)
        {
            var pedido = await _pedidoRepository.BuscarPorIdAsync(id);
            if (pedido == null)
            {
                return false;
            }

            // Edição representa uma nova composição e reprecifica todos os itens pelo catálogo atual.
            var novosItens = await MontarItensAsync(dto);
            var pedidoRecalculado = new Pedido { Itens = novosItens };
            CalculadoraPedido.Calcular(pedidoRecalculado);
            pedido.Subtotal = pedidoRecalculado.Subtotal;
            pedido.ValorDesconto = pedidoRecalculado.ValorDesconto;
            pedido.ValorTotal = pedidoRecalculado.ValorTotal;
            if (dto.NomeCliente is not null)
                pedido.NomeCliente = NormalizarNomeCliente(dto.NomeCliente);
            await _pedidoRepository.AtualizarAsync(pedido, novosItens);
            return true;
        }

        public async Task<bool> ExcluirAsync(int id)
        {
            var pedido = await _pedidoRepository.BuscarPorIdAsync(id);
            if (pedido == null)
            {
                return false;
            }
            await _pedidoRepository.ExcluirAsync(pedido);
            return true;
        }

        private async Task<List<ItemPedido>> MontarItensAsync(PedidoCadastroDTO dto)
        {
            if (dto.Itens == null || dto.Itens.Count == 0 || dto.Itens.Count > 100 ||
                dto.Itens.Any(item => item == null || item.Adicionais == null ||
                    item.Adicionais.Any(adicional => adicional == null)))
            {
                throw new RegraNegocioException(400, "Informe itens e adicionais válidos no pedido.");
            }
            var itens = new List<ItemPedido>();
            var totalLanches = 0;
            var totalBebidas = 0;
            var totaisAdicionais = new Dictionary<int, int>();
            foreach (var entrada in dto.Itens)
            {
                var produto = await _pedidoRepository.BuscarProdutoAsync(entrada.ProdutoId);
                if (produto == null)
                {
                    throw new RegraNegocioException(400, "Produto não encontrado.");
                }
                var categoria = await _pedidoRepository.BuscarCategoriaAsync(produto.CategoriaId);
                bool bebida = string.Equals(categoria?.Nome.Trim(), "Bebida", StringComparison.OrdinalIgnoreCase);
                bool lanche = string.Equals(categoria?.Nome.Trim(), "Lanche", StringComparison.OrdinalIgnoreCase);
                if (lanche && (totalLanches += entrada.Quantidade) > LimitePorCategoria)
                    throw new RegraNegocioException(400, "O limite por comanda é de 10 lanches.");
                if (bebida && (totalBebidas += entrada.Quantidade) > LimitePorCategoria)
                    throw new RegraNegocioException(400, "O limite por comanda é de 10 bebidas.");

                var item = new ItemPedido
                {
                    ProdutoId = produto.Id,
                    Produto = produto,
                    Quantidade = entrada.Quantidade,
                    PrecoUnitario = produto.Preco
                };

                if (entrada.TamanhoBebidaId.HasValue)
                {
                    if (!bebida)
                    {
                        throw new RegraNegocioException(400, "Tamanho só pode ser escolhido para a categoria Bebida.");
                    }
                    var tamanho = await _pedidoRepository.BuscarTamanhoAsync(entrada.TamanhoBebidaId.Value);
                    if (tamanho == null)
                    {
                        throw new RegraNegocioException(400, "Tamanho de bebida não encontrado.");
                    }
                    item.TamanhoBebidaId = tamanho.Id;
                    item.TamanhoBebida = tamanho;
                    item.AcrescimoTamanho = tamanho.Acrescimo;
                }

                if (entrada.Adicionais.Count > 0 && !lanche)
                {
                    throw new RegraNegocioException(400, "Adicionais só podem ser escolhidos para a categoria Lanche.");
                }
                if (entrada.Adicionais.Select(adicional => adicional.AdicionalId).Distinct().Count() != entrada.Adicionais.Count)
                {
                    throw new RegraNegocioException(400, "Agrupe a quantidade de cada adicional na mesma linha.");
                }
                foreach (var entradaAdicional in entrada.Adicionais)
                {
                    var quantidade = totaisAdicionais.GetValueOrDefault(entradaAdicional.AdicionalId) + entradaAdicional.Quantidade;
                    if (quantidade > LimitePorAdicional)
                        throw new RegraNegocioException(400, "O limite por comanda é de 3 unidades de cada adicional.");
                    totaisAdicionais[entradaAdicional.AdicionalId] = quantidade;
                    var adicional = await _pedidoRepository.BuscarAdicionalAsync(entradaAdicional.AdicionalId);
                    if (adicional == null)
                    {
                        throw new RegraNegocioException(400, "Adicional não encontrado.");
                    }
                    item.Adicionais.Add(new ItemPedidoAdicional
                    {
                        AdicionalId = adicional.Id,
                        Adicional = adicional,
                        Quantidade = entradaAdicional.Quantidade,
                        PrecoUnitario = adicional.Preco
                    });
                }
                itens.Add(item);
            }
            return itens;
        }

        private static string? NormalizarNomeCliente(string? nome) =>
            string.IsNullOrWhiteSpace(nome) ? null : nome.Trim();

        private static PedidoRespostaDTO Mapear(Pedido pedido)
        {
            return new PedidoRespostaDTO
            {
                Id = pedido.Id,
                NomeCliente = pedido.NomeCliente,
                DataPedido = DateTime.SpecifyKind(pedido.DataPedido, DateTimeKind.Utc),
                Subtotal = pedido.Subtotal,
                ValorDesconto = pedido.ValorDesconto,
                ValorTotal = pedido.ValorTotal,
                Itens = pedido.Itens.Select(item => new ItemPedidoRespostaDTO
                {
                    Id = item.Id,
                    ProdutoId = item.ProdutoId,
                    ProdutoNome = item.Produto.Nome,
                    Quantidade = item.Quantidade,
                    PrecoUnitario = item.PrecoUnitario,
                    TamanhoBebidaId = item.TamanhoBebidaId,
                    TamanhoDescricao = item.TamanhoBebida?.Descricao,
                    AcrescimoTamanho = item.AcrescimoTamanho,
                    Adicionais = item.Adicionais.Select(adicional => new AdicionalPedidoRespostaDTO
                    {
                        AdicionalId = adicional.AdicionalId,
                        Nome = adicional.Adicional.Nome,
                        Quantidade = adicional.Quantidade,
                        PrecoUnitario = adicional.PrecoUnitario
                    }).ToList()
                }).ToList()
            };
        }
    }
}
