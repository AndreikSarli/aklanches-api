using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace AkLanches.Api.Models
{
    [Table("categorias")]
    public class Categoria
    {
        [Column("id")]
        public int Id { get; set; }

        [Column("nome")]
        [MaxLength(50)]
        public string Nome { get; set; } = string.Empty;

        [Column("essencial")]
        public bool Essencial { get; set; }
    }
}