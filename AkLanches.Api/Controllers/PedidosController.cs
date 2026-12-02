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
    [Authorize(Roles = "Administrador,Operador")]
    [Route("api/[controller]")]
    public class PedidosController : ControllerBase
    {
        private readonly PedidoService _pedidoService;

        public PedidosController(PedidoService pedidoService)
        {
            _pedidoService = pedidoService;
        }

        [ProducesResponseType(typeof(List<PedidoRespostaDTO>), StatusCodes.Status200OK)]
        [HttpGet]
        public async Task<IActionResult> Listar()
        {
            return Ok(await _pedidoService.ListarAsync());
        }

        [ProducesResponseType(typeof(PedidoRespostaDTO), StatusCodes.Status200OK)]
        [HttpGet("{id:int}")]
        public async Task<IActionResult> BuscarPorId(int id)
        {
            var pedido = await _pedidoService.BuscarPorIdAsync(id);
            if (pedido == null)
            {
                return Problem(statusCode: 404, title: "Pedido não encontrado.");
            }
            return Ok(pedido);
        }

        [ProducesResponseType(typeof(PedidoRespostaDTO), StatusCodes.Status201Created)]
        [HttpPost]
        public async Task<IActionResult> Cadastrar(PedidoCadastroDTO dto)
        {
            var pedido = await _pedidoService.CadastrarAsync(dto);
            return CreatedAtAction(nameof(BuscarPorId), new { id = pedido.Id }, pedido);
        }

        [ProducesResponseType(StatusCodes.Status204NoContent)]
        [HttpPut("{id:int}")]
        public async Task<IActionResult> Atualizar(int id, PedidoCadastroDTO dto)
        {
            if (!await _pedidoService.AtualizarAsync(id, dto))
            {
                return Problem(statusCode: 404, title: "Pedido não encontrado.");
            }
            return NoContent();
        }

        [ProducesResponseType(StatusCodes.Status204NoContent)]
        [Authorize(Roles = "Administrador")]
        [HttpDelete("{id:int}")]
        public async Task<IActionResult> Excluir(int id)
        {
            if (!await _pedidoService.ExcluirAsync(id))
            {
                return Problem(statusCode: 404, title: "Pedido não encontrado.");
            }
            return NoContent();
        }
    }
}
