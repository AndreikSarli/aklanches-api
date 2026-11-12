using System.ComponentModel.DataAnnotations.Schema;

namespace AkLanches.Api.Models
{
    [Table("produtos")]
    public class Produto
    {
        [Column("id")]
        public int Id { get; set; }
        [Column("nome")]
        public string Nome { get; set; } = string.Empty;
        [Column("preco")]
        public decimal Preco { get; set; }
        [Column("categoria_id")]
        public int CategoriaId { get; set; }
        [Column("codigo")]
        public string Codigo { get; set; } = string.Empty;
    }
}
