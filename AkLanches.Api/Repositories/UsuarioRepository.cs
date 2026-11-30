using AkLanches.Api.Data;
using AkLanches.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace AkLanches.Api.Repositories
{
    public class UsuarioRepository
    {
        private readonly AkLanchesContext _context;

        public UsuarioRepository(AkLanchesContext context)
        {
            _context = context;
        }

        public Task<Usuario?> BuscarPorNomeAsync(string nome)
        {
            return _context.Usuarios.SingleOrDefaultAsync(usuario => usuario.Nome == nome);
        }

        public Task SalvarAlteracoesAsync()
        {
            return _context.SaveChangesAsync();
        }
    }
}
