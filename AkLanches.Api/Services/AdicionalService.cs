using AkLanches.Api.DTOs;
using AkLanches.Api.Models;
using AkLanches.Api.Repositories;
using AkLanches.Api.Exceptions;

namespace AkLanches.Api.Services
{
    public class AdicionalService
    {
        private readonly AdicionalRepository _adicionalRepository;

        public AdicionalService(AdicionalRepository adicionalRepository)
        {
            _adicionalRepository = adicionalRepository;
        }

        public Task<List<Adicional>> ListarAsync()
        {
            return _adicionalRepository.ListarAsync();
        }

        public Task<Adicional?> BuscarPorIdAsync(int id)
        {
            return _adicionalRepository.BuscarPorIdAsync(id);
        }

        public async Task<Adicional> CadastrarAsync(AdicionalCadastroDTO dto)
        {
            Validar(dto);
            var adicional = new Adicional
            {
                Nome = dto.Nome,
                Preco = dto.Preco,
                Foto = FotoCatalogoService.Preparar(dto.Foto)
            };
            await _adicionalRepository.CadastrarAsync(adicional);
            return adicional;
        }

        public async Task<bool> AtualizarAsync(int id, AdicionalCadastroDTO dto)
        {
            var adicional = await _adicionalRepository.BuscarPorIdAsync(id);
            if (adicional == null)
            {
                return false;
            }
            Validar(dto);
            adicional.Nome = dto.Nome;
            adicional.Preco = dto.Preco;
            if (dto.AlterarFoto || dto.Foto is not null)
            {
                adicional.Foto = FotoCatalogoService.Preparar(dto.Foto);
                adicional.FotoOriginal = null;
            }
            await _adicionalRepository.SalvarAsync();
            return true;
        }

        public async Task<bool> ExcluirAsync(int id)
        {
            var adicional = await _adicionalRepository.BuscarPorIdAsync(id);
            if (adicional == null)
            {
                return false;
            }
            await _adicionalRepository.ExcluirAsync(adicional);
            return true;
        }

        private static void Validar(AdicionalCadastroDTO dto)
        {
            dto.Nome = CatalogoValidacao.Texto(dto.Nome, "Nome", 3, 100);
            CatalogoValidacao.Preco(dto.Preco, 0m, 99999999.99m);
        }
    }
}
