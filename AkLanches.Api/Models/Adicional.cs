using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace AkLanches.Api.Models
{
    [Table("adicionais")]
    public class Adicional
    {
        [Column("id")]
        public int Id { get; set; }
        [Column("nome")]
        [MaxLength(100)]
        public string Nome { get; set; } = string.Empty;
        [Column("preco", TypeName = "decimal(10,2)")]
        public decimal Preco { get; set; }
    }
}
