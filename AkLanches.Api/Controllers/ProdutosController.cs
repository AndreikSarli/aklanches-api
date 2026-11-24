using AkLanches.Api.DTOs;
using AkLanches.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace AkLanches.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class ProdutosController : ControllerBase
    {

        private readonly ProdutoService _produtoService;

        public ProdutosController(ProdutoService produtoService)
        {

            _produtoService = produtoService;
        }

        [HttpGet]
        public async Task<IActionResult> Listar()
        {
            var produtos = await _produtoService.ListarAsync();

            return Ok(produtos);
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> BuscarPorId(int id)
        {
            var produto = await _produtoService.BuscarPorIdAsync(id);

            if (produto == null)
            {
                return NotFound("Produto não encontrado.");
            }

            return Ok(produto);
        }


        [HttpPost]
        public async Task<IActionResult> Cadastrar([FromBody] ProdutoCadastroDTO produto)
        {
            var novoProduto = await _produtoService.CadastrarAsync(produto);

            return CreatedAtAction(
                nameof(BuscarPorId),
                new { id = novoProduto.Id },
                novoProduto
            );
        }


        [HttpPut("{id}")]
        public async Task<IActionResult> Atualizar(int id, [FromBody] ProdutoCadastroDTO produto)
        {
            var atualizado = await _produtoService.AtualizarAsync(id, produto);

            if (!atualizado)
            {
                return NotFound("Produto não encontrado.");
            }

            return NoContent();
        }


        [HttpDelete("{id}")]
        public async Task<IActionResult> Excluir(int id)
        {
            var excluido = await _produtoService.ExcluirAsync(id);

            if (!excluido)
            {
                return NotFound("Produto não encontrado.");
            }

            return NoContent();
        }
    }
}