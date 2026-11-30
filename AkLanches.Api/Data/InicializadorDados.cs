using AkLanches.Api.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace AkLanches.Api.Data
{
    public class InicializadorDados
    {
        private readonly AkLanchesContext _context;
        private readonly IConfiguration _configuracao;
        private readonly IPasswordHasher<Usuario> _hasher;

        public InicializadorDados(AkLanchesContext context, IConfiguration configuracao, IPasswordHasher<Usuario> hasher)
        {
            _context = context;
            _configuracao = configuracao;
            _hasher = hasher;
        }

        public async Task InicializarAsync()
        {
            await AdicionarUsuarioAsync("UsuarioInicial", "Administrador");
            await AdicionarUsuarioAsync("OperadorInicial", "Operador");
            await _context.SaveChangesAsync();
        }

        private async Task AdicionarUsuarioAsync(string secao, string perfil)
        {
            var nome = _configuracao[$"{secao}:Nome"]?.Trim();
            var senha = _configuracao[$"{secao}:Senha"];

            if (string.IsNullOrEmpty(nome) && string.IsNullOrEmpty(senha))
            {
                return;
            }

            if (string.IsNullOrWhiteSpace(nome) || nome.Length > 50)
            {
                throw new InvalidOperationException($"Configure {secao}:Nome com até 50 caracteres.");
            }

            var existe = _context.Usuarios.Local.Any(usuario =>
                string.Equals(usuario.Nome, nome, StringComparison.OrdinalIgnoreCase)) ||
                await _context.Usuarios.AnyAsync(usuario => usuario.Nome == nome);
            if (existe)
            {
                return;
            }

            if (string.IsNullOrWhiteSpace(senha) || senha.Length < 12 || senha.Length > 256)
            {
                throw new InvalidOperationException($"Configure {secao}:Senha com 12 a 256 caracteres.");
            }

            var usuario = new Usuario { Nome = nome, Perfil = perfil };
            usuario.SenhaHash = _hasher.HashPassword(usuario, senha);
            _context.Usuarios.Add(usuario);
        }
    }
}
