using System.ComponentModel.DataAnnotations;

namespace AkLanches.Api.DTOs
{
    public class CategoriaCadastroDTO
    {
        [Required(ErrorMessage = "O nome é obrigatório.")]
        [MinLength(5, ErrorMessage = "O nome deve ter no mínimo 5 caracteres.")]
        [MaxLength(50, ErrorMessage = "O nome deve ter no máximo 50 caracteres.")]
        public string Nome { get; set; } = string.Empty;

        public bool? Essencial { get; set; }
    }
}