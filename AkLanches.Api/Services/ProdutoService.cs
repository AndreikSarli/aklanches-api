using AkLanches.Api.Data;
using AkLanches.Api.DTOs;
using AkLanches.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace AkLanches.Api.Services
{
    public class ProdutoService
    {

        private readonly AkLanchesContext _context;
        public ProdutoService(AkLanchesContext context)
        {
            _context = context;

        }

        public async Task<Produto> CadastrarAsync(ProdutoCadastroDTO dto)
        {
            var novoProduto = new Produto
            {
                Nome = dto.Nome,
                Preco = dto.Preco,
                CategoriaId = dto.CategoriaId,
                Codigo = dto.Codigo
            };

            _context.Produtos.Add(novoProduto);

            await _context.SaveChangesAsync();

            return novoProduto;

        }


        public async Task<List<Produto>> ListarAsync()
        {
            return await _context.Produtos.ToListAsync();
        }

        public async Task<Produto?> BuscarPorIdAsync(int id)
        {
            return await _context.Produtos.FindAsync(id);
        }

        public async Task<bool> AtualizarAsync(int id, ProdutoCadastroDTO produto)
        {
            var produtoExistente = await _context.Produtos.FindAsync(id);

            if (produtoExistente == null)
            {
                return false;
            }

            produtoExistente.Nome = produto.Nome;
            produtoExistente.Preco = produto.Preco;
            produtoExistente.CategoriaId = produto.CategoriaId;
            produtoExistente.Codigo = produto.Codigo;

            await _context.SaveChangesAsync();

            return true;
        }

        public async Task<bool> ExcluirAsync(int id)
        {
            var produtoExistente = await _context.Produtos.FindAsync(id);

            if (produtoExistente == null)
            {
                return false;
            }

            _context.Produtos.Remove(produtoExistente);

            await _context.SaveChangesAsync();

            return true;
        }

    }
}
