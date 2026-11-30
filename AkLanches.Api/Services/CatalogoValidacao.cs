using AkLanches.Api.Exceptions;

namespace AkLanches.Api.Services
{
    internal static class CatalogoValidacao
    {
        public static string Texto(string? valor, string campo, int minimo, int maximo)
        {
            var texto = valor?.Trim() ?? string.Empty;
            if (texto.Length < minimo || texto.Length > maximo)
            {
                throw new RegraNegocioException(400, $"{campo} deve ter entre {minimo} e {maximo} caracteres.");
            }
            return texto;
        }

        public static void Preco(decimal valor, decimal minimo, decimal maximo)
        {
            if (valor < minimo || valor > maximo || decimal.Round(valor, 2) != valor)
            {
                throw new RegraNegocioException(400, "O valor deve respeitar os limites permitidos e ter no máximo duas casas decimais.");
            }
        }
    }
}
