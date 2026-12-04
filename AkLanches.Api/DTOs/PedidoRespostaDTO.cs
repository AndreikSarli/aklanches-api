namespace AkLanches.Api.DTOs
{
    public class PedidoRespostaDTO
    {
        public int Id { get; set; }
        public string? NomeCliente { get; set; }
        public DateTime DataPedido { get; set; }
        public decimal Subtotal { get; set; }
        public decimal ValorDesconto { get; set; }
        public decimal ValorTotal { get; set; }
        public List<ItemPedidoRespostaDTO> Itens { get; set; } = new();
    }

    public class ItemPedidoRespostaDTO
    {
        public int Id { get; set; }
        public int ProdutoId { get; set; }
        public string ProdutoNome { get; set; } = string.Empty;
        public int Quantidade { get; set; }
        public decimal PrecoUnitario { get; set; }
        public int? TamanhoBebidaId { get; set; }
        public string? TamanhoDescricao { get; set; }
        public decimal AcrescimoTamanho { get; set; }
        public List<AdicionalPedidoRespostaDTO> Adicionais { get; set; } = new();
    }

    public class AdicionalPedidoRespostaDTO
    {
        public int AdicionalId { get; set; }
        public string Nome { get; set; } = string.Empty;
        public int Quantidade { get; set; }
        public decimal PrecoUnitario { get; set; }
    }
}
