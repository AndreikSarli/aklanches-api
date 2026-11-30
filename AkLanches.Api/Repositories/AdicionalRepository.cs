using AkLanches.Api.Data;
using AkLanches.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace AkLanches.Api.Repositories
{
    public class AdicionalRepository
    {
        private readonly AkLanchesContext _context;
        public AdicionalRepository(AkLanchesContext context)
        {
            _context = context;
        }

        public Task<List<Adicional>> ListarAsync()
        {
            return _context.Adicionais.AsNoTracking().ToListAsync();
        }

        public async Task<Adicional?> BuscarPorIdAsync(int id)
        {
            return await _context.Adicionais.FindAsync(id);
        }

        public async Task CadastrarAsync(Adicional adicional)
        {
            _context.Adicionais.Add(adicional);
            await _context.SaveChangesAsync();
        }

        public async Task SalvarAsync()
        {
            await _context.SaveChangesAsync();
        }

        public async Task ExcluirAsync(Adicional adicional)
        {
            _context.Adicionais.Remove(adicional);
            await _context.SaveChangesAsync();
        }
    }
}
