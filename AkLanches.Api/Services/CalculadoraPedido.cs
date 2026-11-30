using AkLanches.Api.Exceptions;
using AkLanches.Api.Models;

namespace AkLanches.Api.Services
{
    public static class CalculadoraPedido
    {
        public static void Calcular(Pedido pedido)
        {
            decimal subtotal = 0;
            foreach (var item in pedido.Itens)
            {
                subtotal += item.Quantidade * (item.PrecoUnitario + item.AcrescimoTamanho);
                foreach (var adicional in item.Adicionais)
                {
                    // A quantidade de adicionais já representa o total da linha do pedido.
                    subtotal += adicional.Quantidade * adicional.PrecoUnitario;
                }
            }

            if (subtotal > 99999999.99m)
            {
                throw new RegraNegocioException(400, "O pedido ultrapassa o valor máximo permitido.");
            }

            pedido.Subtotal = subtotal;
            // A Sprint 1 usa >= 30. O arredondamento é explícito para persistir centavos.
            pedido.ValorDesconto = subtotal >= 30m
                ? decimal.Round(subtotal * 0.10m, 2, MidpointRounding.AwayFromZero)
                : 0m;
            pedido.ValorTotal = subtotal - pedido.ValorDesconto;
        }
    }
}
