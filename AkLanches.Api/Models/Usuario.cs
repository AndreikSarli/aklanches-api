using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using System.Text.Json.Serialization;

namespace AkLanches.Api.Models
{
    [Table("usuarios")]
    public class Usuario
    {
        [Column("id")]
        public int Id { get; set; }

        [Required, MaxLength(50)]
        [Column("nome")]
        public string Nome { get; set; } = string.Empty;

        [Required, MaxLength(512)]
        [Column("senha_hash")]
        [JsonIgnore]
        public string SenhaHash { get; set; } = string.Empty;

        [Required, MaxLength(20)]
        [Column("perfil")]
        public string Perfil { get; set; } = "Operador";
    }
}
