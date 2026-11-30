namespace AkLanches.Api.Models
{
    public class ItemPedido
    {
        public int Id { get; set; }

        public int PedidoId { get; set; }

        public int ProdutoId { get; set; }

        public Produto Produto { get; set; } = null!;

        public int Quantidade { get; set; }

        public decimal PrecoUnitario { get; set; }

        public int? TamanhoBebidaId { get; set; }

        public TamanhoBebida? TamanhoBebida { get; set; }

        public decimal AcrescimoTamanho { get; set; }

        public List<ItemPedidoAdicional> Adicionais { get; set; } = new();
    }
}
