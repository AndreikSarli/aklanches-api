namespace AkLanches.Api.Models
{
    public class ItemPedidoAdicional
    {
        public int Id { get; set; }

        public int ItemPedidoId { get; set; }

        public int AdicionalId { get; set; }

        public Adicional Adicional { get; set; } = null!;

        public int Quantidade { get; set; }

        public decimal PrecoUnitario { get; set; }
    }
}
