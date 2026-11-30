using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using AkLanches.Api.DTOs;
using AkLanches.Api.Exceptions;
using AkLanches.Api.Models;
using AkLanches.Api.Repositories;
using AkLanches.Api.Security;
using Microsoft.AspNetCore.Identity;
using Microsoft.IdentityModel.Tokens;

namespace AkLanches.Api.Services
{
    public class AutenticacaoService
    {
        private readonly UsuarioRepository _usuarios;
        private readonly IPasswordHasher<Usuario> _hasher;
        private readonly ConfiguracaoJwt _jwt;
        private static readonly Usuario UsuarioInexistente = new Usuario();
        private static readonly string HashInexistente = new PasswordHasher<Usuario>()
            .HashPassword(UsuarioInexistente, Guid.NewGuid().ToString());

        public AutenticacaoService(UsuarioRepository usuarios, IPasswordHasher<Usuario> hasher, ConfiguracaoJwt jwt)
        {
            _usuarios = usuarios;
            _hasher = hasher;
            _jwt = jwt;
        }

        public async Task<LoginRespostaDTO> LoginAsync(LoginDTO dto)
        {
            var usuario = await _usuarios.BuscarPorNomeAsync(dto.Nome.Trim());
            // Executar a verificação também quando o usuário não existe reduz diferenças de tempo.
            var verificacao = _hasher.VerifyHashedPassword(usuario ?? UsuarioInexistente,
                usuario?.SenhaHash ?? HashInexistente, dto.Senha);

            if (usuario == null || verificacao == PasswordVerificationResult.Failed ||
                (usuario.Perfil != "Administrador" && usuario.Perfil != "Operador"))
            {
                throw new RegraNegocioException(401, "Usuário ou senha inválidos.");
            }

            if (verificacao == PasswordVerificationResult.SuccessRehashNeeded)
            {
                usuario.SenhaHash = _hasher.HashPassword(usuario, dto.Senha);
                await _usuarios.SalvarAlteracoesAsync();
            }

            var agora = DateTime.UtcNow;
            var expiraEm = agora.AddMinutes(_jwt.DuracaoMinutos);
            var claims = new[]
            {
                new Claim(JwtRegisteredClaimNames.Sub, usuario.Id.ToString()),
                new Claim(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString()),
                new Claim(ClaimTypes.Name, usuario.Nome),
                new Claim(ClaimTypes.Role, usuario.Perfil)
            };
            var assinatura = new SigningCredentials(new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_jwt.Chave)),
                SecurityAlgorithms.HmacSha256);
            var token = new JwtSecurityToken(_jwt.Emissor, _jwt.Publico, claims, agora, expiraEm, assinatura);

            return new LoginRespostaDTO
            {
                Token = new JwtSecurityTokenHandler().WriteToken(token),
                Nome = usuario.Nome,
                Perfil = usuario.Perfil,
                ExpiraEm = expiraEm
            };
        }
    }
}
