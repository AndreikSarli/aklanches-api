using AkLanches.Api.Data;
using AkLanches.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace AkLanches.Api.Repositories
{
    public class TamanhoBebidaRepository
    {
        private readonly AkLanchesContext _context;
        public TamanhoBebidaRepository(AkLanchesContext context)
        {
            _context = context;
        }

        public Task<List<TamanhoBebida>> ListarAsync()
        {
            return _context.TamanhosBebida.AsNoTracking().ToListAsync();
        }

        public async Task<TamanhoBebida?> BuscarPorIdAsync(int id)
        {
            return await _context.TamanhosBebida.FindAsync(id);
        }

        public async Task CadastrarAsync(TamanhoBebida tamanhoBebida)
        {
            _context.TamanhosBebida.Add(tamanhoBebida);
            await _context.SaveChangesAsync();
        }

        public async Task SalvarAsync()
        {
            await _context.SaveChangesAsync();
        }

        public async Task ExcluirAsync(TamanhoBebida tamanhoBebida)
        {
            _context.TamanhosBebida.Remove(tamanhoBebida);
            await _context.SaveChangesAsync();
        }
    }
}
