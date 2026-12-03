using System.ComponentModel.DataAnnotations;

namespace AkLanches.Api.DTOs
{
    public class AdicionalCadastroDTO
    {
        [Required]
        [StringLength(100, MinimumLength = 3)]
        public string Nome { get; set; } = string.Empty;
        [Range(typeof(decimal), "0", "99999999.99", ParseLimitsInInvariantCulture = true,
            ErrorMessage = "O valor deve estar entre 0 e 99.999.999,99.")]
        public decimal Preco { get; set; }

        // Ausência da foto mantém o cadastro existente.
        // AlterarFoto = true com Foto = null remove a imagem.
        public bool AlterarFoto { get; set; }

        [MaxLength(5 * 1024 * 1024)]
        public byte[]? Foto { get; set; }
    }
}
