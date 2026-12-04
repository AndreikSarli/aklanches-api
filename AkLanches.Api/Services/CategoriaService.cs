using AkLanches.Api.DTOs;
using AkLanches.Api.Models;
using AkLanches.Api.Repositories;
using AkLanches.Api.Exceptions;

namespace AkLanches.Api.Services
{
    public class CategoriaService
    {
        private readonly CategoriaRepository _categoriaRepository;

        public CategoriaService(CategoriaRepository categoriaRepository)
        {
            _categoriaRepository = categoriaRepository;
        }

        public Task<List<Categoria>> ListarAsync()
        {
            return _categoriaRepository.ListarAsync();
        }

        public Task<Categoria?> BuscarPorIdAsync(int id)
        {
            return _categoriaRepository.BuscarPorIdAsync(id);
        }

        public async Task<Categoria> CadastrarAsync(CategoriaCadastroDTO dto)
        {
            Validar(dto);
            var categoria = new Categoria
            {
                Nome = dto.Nome,
                Essencial = CategoriaDoBalcao(dto.Nome) || dto.Essencial == true
            };
            await _categoriaRepository.CadastrarAsync(categoria);
            return categoria;
        }

        public async Task<bool> AtualizarAsync(int id, CategoriaCadastroDTO dto)
        {
            var categoria = await _categoriaRepository.BuscarPorIdAsync(id);
            if (categoria == null)
            {
                return false;
            }
            Validar(dto);
            var nomeAtual = categoria.Nome.Trim();
            if (CategoriaDoBalcao(nomeAtual) && !nomeAtual.Equals(dto.Nome, StringComparison.OrdinalIgnoreCase))
            {
                throw new RegraNegocioException(409, "O nome desta categoria é usado nas regras do balcão e deve ser mantido.");
            }
            categoria.Nome = dto.Nome;
            categoria.Essencial = CategoriaDoBalcao(dto.Nome) || (dto.Essencial ?? categoria.Essencial);
            await _categoriaRepository.SalvarAsync();
            return true;
        }

        public async Task<bool> ExcluirAsync(int id)
        {
            var categoria = await _categoriaRepository.BuscarPorIdAsync(id);
            if (categoria == null)
            {
                return false;
            }
            if (categoria.Essencial || CategoriaDoBalcao(categoria.Nome.Trim()))
            {
                throw new RegraNegocioException(409, "Uma categoria essencial não pode ser excluída.");
            }
            await _categoriaRepository.ExcluirAsync(categoria);
            return true;
        }

        private static bool CategoriaDoBalcao(string nome)
        {
            return nome.Equals("Lanche", StringComparison.OrdinalIgnoreCase)
                || nome.Equals("Bebida", StringComparison.OrdinalIgnoreCase);
        }

        private static void Validar(CategoriaCadastroDTO dto)
        {
            dto.Nome = CatalogoValidacao.Texto(dto.Nome, "Nome", 5, 50);
        }
    }
}
