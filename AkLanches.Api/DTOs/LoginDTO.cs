using System.ComponentModel.DataAnnotations;

namespace AkLanches.Api.DTOs
{
    public class LoginDTO
    {
        [Required(ErrorMessage = "Informe o nome de usuário."), MaxLength(50)]
        public string Nome { get; set; } = string.Empty;

        [Required(ErrorMessage = "Informe a senha."), MaxLength(256)]
        public string Senha { get; set; } = string.Empty;
    }
}
