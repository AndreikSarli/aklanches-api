using AkLanches.Api.DTOs;
using AkLanches.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace AkLanches.Api.Controllers
{
    [ApiController]
    [Route("api/autenticacao")]
    public class AutenticacaoController : ControllerBase
    {
        private readonly AutenticacaoService _autenticacao;

        public AutenticacaoController(AutenticacaoService autenticacao)
        {
            _autenticacao = autenticacao;
        }

        [ProducesResponseType(typeof(LoginRespostaDTO), StatusCodes.Status200OK)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
        [HttpPost("login")]
        [AllowAnonymous]
        [EnableRateLimiting("login")]
        public async Task<ActionResult<LoginRespostaDTO>> Login(LoginDTO dto)
        {
            return Ok(await _autenticacao.LoginAsync(dto));
        }
    }
}
