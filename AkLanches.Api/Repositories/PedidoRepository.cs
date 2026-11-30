using AkLanches.Api.Data;
using AkLanches.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace AkLanches.Api.Repositories
{
    public class PedidoRepository
    {
        private readonly AkLanchesContext _context;

        public PedidoRepository(AkLanchesContext context)
        {
            _context = context;
        }

        private IQueryable<Pedido> ConsultarCompleto()
        {
            return _context.Pedidos.AsSingleQuery()
                .Include(pedido => pedido.Itens).ThenInclude(item => item.Produto)
                .Include(pedido => pedido.Itens).ThenInclude(item => item.TamanhoBebida)
                .Include(pedido => pedido.Itens).ThenInclude(item => item.Adicionais)
                    .ThenInclude(adicional => adicional.Adicional);
        }

        public Task<List<Pedido>> ListarAsync()
        {
            return ConsultarCompleto().AsNoTracking().OrderByDescending(pedido => pedido.Id).ToListAsync();
        }

        public Task<Pedido?> BuscarPorIdAsync(int id)
        {
            return ConsultarCompleto().FirstOrDefaultAsync(pedido => pedido.Id == id);
        }

        public Task<Produto?> BuscarProdutoAsync(int id)
        {
            return _context.Produtos.FindAsync(id).AsTask();
        }

        public Task<Categoria?> BuscarCategoriaAsync(int id)
        {
            return _context.Categorias.FindAsync(id).AsTask();
        }

        public Task<TamanhoBebida?> BuscarTamanhoAsync(int id)
        {
            return _context.TamanhosBebida.FindAsync(id).AsTask();
        }

        public Task<Adicional?> BuscarAdicionalAsync(int id)
        {
            return _context.Adicionais.FindAsync(id).AsTask();
        }

        public async Task CadastrarAsync(Pedido pedido)
        {
            _context.Pedidos.Add(pedido);
            await _context.SaveChangesAsync();
        }

        public async Task AtualizarAsync(Pedido pedido, List<ItemPedido> novosItens)
        {
            _context.ItensPedido.RemoveRange(pedido.Itens);
            pedido.Itens = novosItens;
            // Um único SaveChanges garante transação para remover e substituir todos os filhos.
            await _context.SaveChangesAsync();
        }

        public async Task ExcluirAsync(Pedido pedido)
        {
            _context.Pedidos.Remove(pedido);
            await _context.SaveChangesAsync();
        }
    }
}
