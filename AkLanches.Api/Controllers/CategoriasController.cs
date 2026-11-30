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
    public class CategoriasController : ControllerBase
    {
        private readonly CategoriaService _categoriaService;
        public CategoriasController(CategoriaService categoriaService)
        {
            _categoriaService = categoriaService;
        }

        [ProducesResponseType(typeof(List<Categoria>), StatusCodes.Status200OK)]
        [HttpGet]
        public async Task<IActionResult> Listar()
        {
            return Ok(await _categoriaService.ListarAsync());
        }

        [ProducesResponseType(typeof(Categoria), StatusCodes.Status200OK)]
        [HttpGet("{id}")]
        public async Task<IActionResult> BuscarPorId(int id)
        {
            var categoria = await _categoriaService.BuscarPorIdAsync(id);
            if (categoria == null)
            {
                return Problem(statusCode: 404, title: "Categoria não encontrada.");
            }
            return Ok(categoria);
        }

        [ProducesResponseType(typeof(Categoria), StatusCodes.Status201Created)]
        [HttpPost]
        [Authorize(Roles = "Administrador")]
        public async Task<IActionResult> Cadastrar([FromBody] CategoriaCadastroDTO dto)
        {
            var categoria = await _categoriaService.CadastrarAsync(dto);
            return CreatedAtAction(nameof(BuscarPorId), new { id = categoria.Id }, categoria);
        }

        [ProducesResponseType(StatusCodes.Status204NoContent)]
        [HttpPut("{id}")]
        [Authorize(Roles = "Administrador")]
        public async Task<IActionResult> Atualizar(int id, [FromBody] CategoriaCadastroDTO dto)
        {
            if (!await _categoriaService.AtualizarAsync(id, dto))
            {
                return Problem(statusCode: 404, title: "Categoria não encontrada.");
            }
            return NoContent();
        }

        [ProducesResponseType(StatusCodes.Status204NoContent)]
        [HttpDelete("{id}")]
        [Authorize(Roles = "Administrador")]
        public async Task<IActionResult> Excluir(int id)
        {
            if (!await _categoriaService.ExcluirAsync(id))
            {
                return Problem(statusCode: 404, title: "Categoria não encontrada.");
            }
            return NoContent();
        }
    }
}
