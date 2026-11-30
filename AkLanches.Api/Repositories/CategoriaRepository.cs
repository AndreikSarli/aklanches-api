using AkLanches.Api.Data;
using AkLanches.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace AkLanches.Api.Repositories
{
    public class CategoriaRepository
    {
        private readonly AkLanchesContext _context;
        public CategoriaRepository(AkLanchesContext context)
        {
            _context = context;
        }

        public Task<List<Categoria>> ListarAsync()
        {
            return _context.Categorias.AsNoTracking().ToListAsync();
        }

        public async Task<Categoria?> BuscarPorIdAsync(int id)
        {
            return await _context.Categorias.FindAsync(id);
        }

        public async Task CadastrarAsync(Categoria categoria)
        {
            _context.Categorias.Add(categoria);
            await _context.SaveChangesAsync();
        }

        public async Task SalvarAsync()
        {
            await _context.SaveChangesAsync();
        }

        public async Task ExcluirAsync(Categoria categoria)
        {
            _context.Categorias.Remove(categoria);
            await _context.SaveChangesAsync();
        }
    }
}
