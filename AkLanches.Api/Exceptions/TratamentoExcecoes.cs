using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;

namespace AkLanches.Api.Exceptions
{
    public class TratamentoExcecoes : IExceptionHandler
    {
        private readonly ILogger<TratamentoExcecoes> _logger;
        private readonly IProblemDetailsService _problemDetails;

        public TratamentoExcecoes(ILogger<TratamentoExcecoes> logger, IProblemDetailsService problemDetails)
        {
            _logger = logger;
            _problemDetails = problemDetails;
        }

        public async ValueTask<bool> TryHandleAsync(HttpContext contexto, Exception excecao, CancellationToken cancellationToken)
        {
            int status = 500;
            string mensagem = "Não foi possível concluir a operação. Tente novamente.";
            if (excecao is RegraNegocioException regra)
            {
                status = regra.Status;
                mensagem = regra.Message;
            }
            else
            {
                // Não registrar SQL, parâmetros nem detalhes que possam conter dados sensíveis.
                _logger.LogError("Falha inesperada {Tipo}. Referência {TraceId}.", excecao.GetType().Name, contexto.TraceIdentifier);
            }
            contexto.Response.StatusCode = status;
            await _problemDetails.WriteAsync(new ProblemDetailsContext
            {
                HttpContext = contexto,
                ProblemDetails = new ProblemDetails
                {
                    Status = status,
                    Title = mensagem,
                    Extensions = { ["traceId"] = contexto.TraceIdentifier }
                }
            });
            return true;
        }
    }
}
