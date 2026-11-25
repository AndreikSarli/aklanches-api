using AkLanches.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace AkLanches.Api.Data
{
    public class AkLanchesContext : DbContext
    {
        public AkLanchesContext(DbContextOptions<AkLanchesContext> options) : base(options)
        {
        }

        public DbSet<Produto> Produtos { get; set; }

        public DbSet<Categoria> Categorias { get; set; }
    }


}
