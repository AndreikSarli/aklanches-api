using System.Text;

namespace AkLanches.Api.Security
{
    public class ConfiguracaoJwt
    {
        public string Chave { get; private init; } = string.Empty;
        public string Emissor { get; private init; } = string.Empty;
        public string Publico { get; private init; } = string.Empty;
        public int DuracaoMinutos { get; } = 60;

        public static ConfiguracaoJwt Carregar(IConfiguration configuracao)
        {
            var chave = configuracao["Jwt:Chave"];
            var emissor = configuracao["Jwt:Emissor"];
            var publico = configuracao["Jwt:Publico"];

            if (string.IsNullOrWhiteSpace(chave) || Encoding.UTF8.GetByteCount(chave) < 32)
            {
                throw new InvalidOperationException("Configure Jwt:Chave com pelo menos 32 bytes, fora do código-fonte.");
            }

            if (string.IsNullOrWhiteSpace(emissor) || string.IsNullOrWhiteSpace(publico))
            {
                throw new InvalidOperationException("Configure Jwt:Emissor e Jwt:Publico.");
            }

            return new ConfiguracaoJwt { Chave = chave, Emissor = emissor, Publico = publico };
        }
    }
}
