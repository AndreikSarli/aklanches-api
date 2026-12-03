using AkLanches.Api.DTOs;
using AkLanches.Api.Models;
using AkLanches.Api.Repositories;
using AkLanches.Api.Exceptions;

namespace AkLanches.Api.Services
{
    public class ProdutoService
    {
        private readonly ProdutoRepository _produtoRepository;
        private readonly CategoriaRepository _categoriaRepository;

        public ProdutoService(ProdutoRepository produtoRepository, CategoriaRepository categoriaRepository)
        {
            _produtoRepository = produtoRepository;
            _categoriaRepository = categoriaRepository;
        }

        public Task<List<Produto>> ListarAsync()
        {
            return _produtoRepository.ListarAsync();
        }

        public Task<Produto?> BuscarPorIdAsync(int id)
        {
            return _produtoRepository.BuscarPorIdAsync(id);
        }

        public async Task<Produto> CadastrarAsync(ProdutoCadastroDTO dto)
        {
            await ValidarAsync(dto);
            var produto = new Produto
            {
                Nome = dto.Nome,
                Preco = dto.Preco,
                CategoriaId = dto.CategoriaId,
                Codigo = dto.Codigo,
                Foto = FotoCatalogoService.Preparar(dto.Foto)
            };
            await _produtoRepository.CadastrarAsync(produto);
            return produto;
        }

        public async Task<bool> AtualizarAsync(int id, ProdutoCadastroDTO dto)
        {
            var produto = await _produtoRepository.BuscarPorIdAsync(id);
            if (produto == null)
            {
                return false;
            }
            await ValidarAsync(dto);
            produto.Nome = dto.Nome;
            produto.Preco = dto.Preco;
            produto.CategoriaId = dto.CategoriaId;
            produto.Codigo = dto.Codigo;
            if (dto.AlterarFoto || dto.Foto is not null)
            {
                produto.Foto = FotoCatalogoService.Preparar(dto.Foto);
                produto.FotoOriginal = null;
            }
            await _produtoRepository.SalvarAsync();
            return true;
        }

        public async Task<bool> ExcluirAsync(int id)
        {
            var produto = await _produtoRepository.BuscarPorIdAsync(id);
            if (produto == null)
            {
                return false;
            }
            await _produtoRepository.ExcluirAsync(produto);
            return true;
        }

        private async Task ValidarAsync(ProdutoCadastroDTO dto)
        {
            dto.Nome = CatalogoValidacao.Texto(dto.Nome, "Nome", 3, 100);
            dto.Codigo = CatalogoValidacao.Texto(dto.Codigo, "Código", 3, 20);
            CatalogoValidacao.Preco(dto.Preco, 0.01m, 10000m);
            if (await _categoriaRepository.BuscarPorIdAsync(dto.CategoriaId) == null)
            {
                throw new RegraNegocioException(400, "A categoria informada não existe.");
            }
        }
    }
}
