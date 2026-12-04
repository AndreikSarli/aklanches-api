using System.ComponentModel.DataAnnotations;

namespace AkLanches.Api.DTOs
{
    public class PedidoCadastroDTO
    {
        [MaxLength(100)]
        public string? NomeCliente { get; set; }

        [Required, MinLength(1), MaxLength(100)]
        public List<ItemPedidoCadastroDTO> Itens { get; set; } = new();
    }

    public class ItemPedidoCadastroDTO
    {
        [Range(1, int.MaxValue)]
        public int ProdutoId { get; set; }

        [Range(1, 1000)]
        public int Quantidade { get; set; }

        [Range(1, int.MaxValue)]
        public int? TamanhoBebidaId { get; set; }

        [Required, MaxLength(100)]
        public List<AdicionalPedidoCadastroDTO> Adicionais { get; set; } = new();
    }

    public class AdicionalPedidoCadastroDTO
    {
        [Range(1, int.MaxValue)]
        public int AdicionalId { get; set; }

        [Range(1, 10000)]
        public int Quantidade { get; set; }
    }
}
