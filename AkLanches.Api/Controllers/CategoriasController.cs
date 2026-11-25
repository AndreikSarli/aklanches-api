using AkLanches.Api.DTOs;
using AkLanches.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace AkLanches.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class CategoriasController : ControllerBase
    {
        private readonly CategoriaService _categoriaService;

        public CategoriasController(CategoriaService categoriaService)
        {
            _categoriaService = categoriaService;
        }

        [HttpGet]
        public async Task<IActionResult> Listar()
        {
            var categorias = await _categoriaService.ListarAsync();

            return Ok(categorias);
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> BuscarPorId(int id)
        {
            var categoria = await _categoriaService.BuscarPorIdAsync(id);

            if (categoria == null)
            {
                return NotFound("Categoria não encontrada.");
            }

            return Ok(categoria);
        }

        [HttpPost]
        public async Task<IActionResult> Cadastrar([FromBody] CategoriaCadastroDTO categoria)
        {
            var novaCategoria = await _categoriaService.CadastrarAsync(categoria);

            return CreatedAtAction(
                nameof(BuscarPorId),
                new { id = novaCategoria.Id },
                novaCategoria
            );
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> Atualizar(int id, [FromBody] CategoriaCadastroDTO categoria)
        {
            var atualizado = await _categoriaService.AtualizarAsync(id, categoria);

            if (!atualizado)
            {
                return NotFound("Categoria não encontrada.");
            }

            return NoContent();
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> Excluir(int id)
        {
            var excluido = await _categoriaService.ExcluirAsync(id);

            if (!excluido)
            {
                return NotFound("Categoria não encontrada.");
            }

            return NoContent();
        }
    }
}