using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace AkLanches.Api.Models
{
    [Table("tamanhos_bebida")]
    public class TamanhoBebida
    {
        [Column("id")]
        public int Id { get; set; }
        [Column("descricao")]
        [MaxLength(20)]
        public string Descricao { get; set; } = string.Empty;
        [Column("acrescimo", TypeName = "decimal(10,2)")]
        public decimal Acrescimo { get; set; }
    }
}
