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
    public class AdicionaisController : ControllerBase
    {
        private readonly AdicionalService _adicionalService;
        public AdicionaisController(AdicionalService adicionalService)
        {
            _adicionalService = adicionalService;
        }

        [ProducesResponseType(typeof(List<Adicional>), StatusCodes.Status200OK)]
        [HttpGet]
        public async Task<IActionResult> Listar()
        {
            return Ok(await _adicionalService.ListarAsync());
        }

        [ProducesResponseType(typeof(Adicional), StatusCodes.Status200OK)]
        [HttpGet("{id}")]
        public async Task<IActionResult> BuscarPorId(int id)
        {
            var adicional = await _adicionalService.BuscarPorIdAsync(id);
            if (adicional == null)
            {
                return Problem(statusCode: 404, title: "Adicional não encontrado.");
            }
            return Ok(adicional);
        }

        [ProducesResponseType(typeof(Adicional), StatusCodes.Status201Created)]
        [HttpPost]
        [Authorize(Roles = "Administrador")]
        [RequestSizeLimit(7_100_000)]
        public async Task<IActionResult> Cadastrar([FromBody] AdicionalCadastroDTO dto)
        {
            var adicional = await _adicionalService.CadastrarAsync(dto);
            return CreatedAtAction(nameof(BuscarPorId), new { id = adicional.Id }, adicional);
        }

        [ProducesResponseType(StatusCodes.Status204NoContent)]
        [HttpPut("{id}")]
        [Authorize(Roles = "Administrador")]
        [RequestSizeLimit(7_100_000)]
        public async Task<IActionResult> Atualizar(int id, [FromBody] AdicionalCadastroDTO dto)
        {
            if (!await _adicionalService.AtualizarAsync(id, dto))
            {
                return Problem(statusCode: 404, title: "Adicional não encontrado.");
            }
            return NoContent();
        }

        [ProducesResponseType(StatusCodes.Status204NoContent)]
        [HttpDelete("{id}")]
        [Authorize(Roles = "Administrador")]
        public async Task<IActionResult> Excluir(int id)
        {
            if (!await _adicionalService.ExcluirAsync(id))
            {
                return Problem(statusCode: 404, title: "Adicional não encontrado.");
            }
            return NoContent();
        }
    }
}
