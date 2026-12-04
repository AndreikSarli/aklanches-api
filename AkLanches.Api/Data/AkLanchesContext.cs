using AkLanches.Api.Exceptions;
using AkLanches.Api.Models;
using Microsoft.EntityFrameworkCore;
using MySqlConnector;

namespace AkLanches.Api.Data
{
    public class AkLanchesContext : DbContext
    {
        public AkLanchesContext(DbContextOptions<AkLanchesContext> options) : base(options)
        {
        }

        public DbSet<Produto> Produtos { get; set; }
        public DbSet<Categoria> Categorias { get; set; }
        public DbSet<Adicional> Adicionais { get; set; }
        public DbSet<TamanhoBebida> TamanhosBebida { get; set; }
        public DbSet<Pedido> Pedidos { get; set; }
        public DbSet<ItemPedido> ItensPedido { get; set; }
        public DbSet<ItemPedidoAdicional> ItensPedidoAdicionais { get; set; }
        public DbSet<Usuario> Usuarios { get; set; }

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            modelBuilder.UseCollation("utf8mb4_0900_ai_ci").HasCharSet("utf8mb4");
            var produto = modelBuilder.Entity<Produto>();
            produto.Property(produto => produto.Nome).HasMaxLength(100).IsRequired();
            produto.Property(produto => produto.Codigo).HasMaxLength(20).IsRequired();
            produto.Property(produto => produto.Preco).HasPrecision(10, 2);
            produto.HasIndex(produto => produto.Codigo).IsUnique().HasDatabaseName("codigo");
            produto.HasOne<Categoria>().WithMany().HasForeignKey(produto => produto.CategoriaId)
                .OnDelete(DeleteBehavior.Restrict);
            produto.ToTable("produtos", tabela => tabela.HasCheckConstraint("chk_preco_produtos", "preco >= 0"));
            modelBuilder.Entity<Categoria>().Property(categoria => categoria.Nome).IsRequired();
            modelBuilder.Entity<Adicional>().Property(adicional => adicional.Preco).HasPrecision(10, 2);
            modelBuilder.Entity<TamanhoBebida>().Property(tamanho => tamanho.Acrescimo).HasPrecision(10, 2);
            modelBuilder.Entity<TamanhoBebida>().HasIndex(tamanho => tamanho.Descricao)
                .IsUnique().HasDatabaseName("descricao");
            modelBuilder.Entity<Usuario>().HasIndex(usuario => usuario.Nome).IsUnique();

            var pedido = modelBuilder.Entity<Pedido>();
            pedido.ToTable("pedidos");
            pedido.Property(pedido => pedido.Id).HasColumnName("id");
            pedido.Property(pedido => pedido.NomeCliente).HasColumnName("nome_cliente").HasMaxLength(100);
            pedido.Property(pedido => pedido.DataPedido).HasColumnName("data_pedido").HasColumnType("datetime")
                .HasDefaultValueSql("CURRENT_TIMESTAMP");
            pedido.Property(pedido => pedido.Subtotal).HasColumnName("subtotal").HasPrecision(10, 2);
            pedido.Property(pedido => pedido.ValorDesconto).HasColumnName("valor_desconto").HasPrecision(10, 2);
            pedido.Property(pedido => pedido.ValorTotal).HasColumnName("valor_total").HasPrecision(10, 2);
            pedido.HasMany(pedido => pedido.Itens).WithOne().HasForeignKey(item => item.PedidoId)
                .OnDelete(DeleteBehavior.Cascade);

            var item = modelBuilder.Entity<ItemPedido>();
            item.ToTable("itens_pedido", tabela => tabela.HasCheckConstraint("chk_quantidade_itens", "quantidade > 0"));
            item.Property(item => item.Id).HasColumnName("id");
            item.Property(item => item.PedidoId).HasColumnName("pedido_id");
            item.Property(item => item.ProdutoId).HasColumnName("produto_id");
            item.Property(item => item.Quantidade).HasColumnName("quantidade");
            item.Property(item => item.PrecoUnitario).HasColumnName("preco_unitario").HasPrecision(10, 2);
            item.Property(item => item.TamanhoBebidaId).HasColumnName("tamanho_bebida_id");
            item.Property(item => item.AcrescimoTamanho).HasColumnName("acrescimo_tamanho")
                .HasPrecision(10, 2).HasDefaultValue(0m);
            item.HasOne(item => item.Produto).WithMany().HasForeignKey(item => item.ProdutoId)
                .OnDelete(DeleteBehavior.Restrict);
            item.HasOne(item => item.TamanhoBebida).WithMany().HasForeignKey(item => item.TamanhoBebidaId)
                .OnDelete(DeleteBehavior.Restrict);
            item.HasMany(item => item.Adicionais).WithOne().HasForeignKey(adicional => adicional.ItemPedidoId)
                .OnDelete(DeleteBehavior.Cascade);

            var itemAdicional = modelBuilder.Entity<ItemPedidoAdicional>();
            itemAdicional.ToTable("itens_pedido_adicionais", tabela =>
                tabela.HasCheckConstraint("chk_quantidade_adicionais", "quantidade > 0"));
            itemAdicional.Property(adicional => adicional.Id).HasColumnName("id");
            itemAdicional.Property(adicional => adicional.ItemPedidoId).HasColumnName("item_pedido_id");
            itemAdicional.Property(adicional => adicional.AdicionalId).HasColumnName("adicional_id");
            itemAdicional.Property(adicional => adicional.Quantidade).HasColumnName("quantidade");
            itemAdicional.Property(adicional => adicional.PrecoUnitario).HasColumnName("preco_unitario").HasPrecision(10, 2);
            itemAdicional.HasOne(adicional => adicional.Adicional).WithMany()
                .HasForeignKey(adicional => adicional.AdicionalId).OnDelete(DeleteBehavior.Restrict);
        }

        public override async Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
        {
            try
            {
                return await base.SaveChangesAsync(cancellationToken);
            }
            catch (DbUpdateException ex) when (ex.InnerException is MySqlException { Number: 1062 })
            {
                throw new RegraNegocioException(409, "Já existe um cadastro com esse código, descrição ou nome de usuário.");
            }
            catch (DbUpdateException ex) when (ex.InnerException is MySqlException { Number: 1451 })
            {
                throw new RegraNegocioException(409, "O cadastro está em uso e não pode ser excluído.");
            }
            catch (DbUpdateException ex) when (ex.InnerException is MySqlException { Number: 1452 })
            {
                throw new RegraNegocioException(409, "Um cadastro relacionado não está mais disponível. Atualize a página.");
            }
        }
    }
}
