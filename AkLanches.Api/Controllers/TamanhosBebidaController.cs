using AkLanches.Api.Models;
using AkLanches.Api.DTOs;
using AkLanches.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AkLanches.Api.Controllers
{
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status500InternalServerError)]
    [ApiController]
    [Authorize]
    [Route("api/[controller]")]
    public class TamanhosBebidaController : ControllerBase
    {
        private readonly TamanhoBebidaService _tamanhoBebidaService;
        public TamanhosBebidaController(TamanhoBebidaService tamanhoBebidaService)
        {
            _tamanhoBebidaService = tamanhoBebidaService;
        }

        [ProducesResponseType(typeof(List<TamanhoBebida>), StatusCodes.Status200OK)]
        [HttpGet]
        public async Task<IActionResult> Listar()
        {
            return Ok(await _tamanhoBebidaService.ListarAsync());
        }

        [ProducesResponseType(typeof(TamanhoBebida), StatusCodes.Status200OK)]
        [HttpGet("{id}")]
        public async Task<IActionResult> BuscarPorId(int id)
        {
            var tamanhoBebida = await _tamanhoBebidaService.BuscarPorIdAsync(id);
            if (tamanhoBebida == null)
            {
                return Problem(statusCode: 404, title: "Tamanho de bebida não encontrado.");
            }
            return Ok(tamanhoBebida);
        }

        [ProducesResponseType(typeof(TamanhoBebida), StatusCodes.Status201Created)]
        [HttpPost]
        [Authorize(Roles = "Administrador")]
        public async Task<IActionResult> Cadastrar([FromBody] TamanhoBebidaCadastroDTO dto)
        {
            var tamanhoBebida = await _tamanhoBebidaService.CadastrarAsync(dto);
            return CreatedAtAction(nameof(BuscarPorId), new { id = tamanhoBebida.Id }, tamanhoBebida);
        }

        [ProducesResponseType(StatusCodes.Status204NoContent)]
        [HttpPut("{id}")]
        [Authorize(Roles = "Administrador")]
        public async Task<IActionResult> Atualizar(int id, [FromBody] TamanhoBebidaCadastroDTO dto)
        {
            if (!await _tamanhoBebidaService.AtualizarAsync(id, dto))
            {
                return Problem(statusCode: 404, title: "Tamanho de bebida não encontrado.");
            }
            return NoContent();
        }

        [ProducesResponseType(StatusCodes.Status204NoContent)]
        [HttpDelete("{id}")]
        [Authorize(Roles = "Administrador")]
        public async Task<IActionResult> Excluir(int id)
        {
            if (!await _tamanhoBebidaService.ExcluirAsync(id))
            {
                return Problem(statusCode: 404, title: "Tamanho de bebida não encontrado.");
            }
            return NoContent();
        }
    }
}
