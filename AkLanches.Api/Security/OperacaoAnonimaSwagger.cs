using Microsoft.AspNetCore.Authorization;
using Microsoft.OpenApi;
using Swashbuckle.AspNetCore.SwaggerGen;

namespace AkLanches.Api.Security
{
    public class OperacaoAnonimaSwagger : IOperationFilter
    {
        public void Apply(OpenApiOperation operacao, OperationFilterContext contexto)
        {
            if (contexto.ApiDescription.ActionDescriptor.EndpointMetadata.OfType<IAllowAnonymous>().Any())
            {
                operacao.Security = new List<OpenApiSecurityRequirement>();
            }
        }
    }
}
