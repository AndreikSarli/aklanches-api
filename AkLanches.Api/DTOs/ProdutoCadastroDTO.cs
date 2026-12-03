using System.ComponentModel.DataAnnotations;

namespace AkLanches.Api.DTOs
{
    public class ProdutoCadastroDTO
    {
        [Required(ErrorMessage = "O campo 'Nome' é obrigatório.")]
        [MinLength(3, ErrorMessage = "O campo 'Nome' deve ter no mínimo 3 caracteres.")]
        [MaxLength(100)]
        public string Nome { get; set; } = string.Empty;

        [Range(typeof(decimal), "0.01", "10000.00",
            ParseLimitsInInvariantCulture = true,
         ErrorMessage = "O preço deve estar entre R$ 0,01 e R$ 10.000,00.")]
        public decimal Preco { get; set; }

        [Range(1, int.MaxValue, ErrorMessage = "O campo 'CategoriaId' deve ser um número positivo.")]
        public int CategoriaId { get; set; }

        [Required(ErrorMessage = "O código é obrigatório.")]
        [MinLength(3, ErrorMessage = "O código deve ter no mínimo 3 caracteres.")]
        [MaxLength(20)]
        public string Codigo { get; set; } = string.Empty;

        // Ausência da foto mantém o cadastro existente.
        // AlterarFoto = true com Foto = null remove a imagem.
        public bool AlterarFoto { get; set; }

        [MaxLength(5 * 1024 * 1024)]
        public byte[]? Foto { get; set; }
    }
}
