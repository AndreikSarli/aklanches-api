namespace AkLanches.Api.Models
{
    public class Pedido
    {
        public int Id { get; set; }

        public string? NomeCliente { get; set; }

        public DateTime DataPedido { get; set; }

        public decimal Subtotal { get; set; }

        public decimal ValorDesconto { get; set; }

        public decimal ValorTotal { get; set; }

        public List<ItemPedido> Itens { get; set; } = new();
    }
}
