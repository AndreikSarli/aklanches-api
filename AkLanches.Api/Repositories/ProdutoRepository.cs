using AkLanches.Api.Data;
using AkLanches.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace AkLanches.Api.Repositories
{
    public class ProdutoRepository
    {
        private readonly AkLanchesContext _context;
        public ProdutoRepository(AkLanchesContext context)
        {
            _context = context;
        }

        public Task<List<Produto>> ListarAsync()
        {
            return _context.Produtos.AsNoTracking().ToListAsync();
        }

        public async Task<Produto?> BuscarPorIdAsync(int id)
        {
            return await _context.Produtos.FindAsync(id);
        }

        public async Task CadastrarAsync(Produto produto)
        {
            _context.Produtos.Add(produto);
            await _context.SaveChangesAsync();
        }

        public async Task SalvarAsync()
        {
            await _context.SaveChangesAsync();
        }

        public async Task ExcluirAsync(Produto produto)
        {
            _context.Produtos.Remove(produto);
            await _context.SaveChangesAsync();
        }
    }
}
