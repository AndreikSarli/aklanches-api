using AkLanches.Api.DTOs;
using AkLanches.Api.Models;
using AkLanches.Api.Repositories;
using AkLanches.Api.Exceptions;

namespace AkLanches.Api.Services
{
    public class TamanhoBebidaService
    {
        private readonly TamanhoBebidaRepository _tamanhoBebidaRepository;

        public TamanhoBebidaService(TamanhoBebidaRepository tamanhoBebidaRepository)
        {
            _tamanhoBebidaRepository = tamanhoBebidaRepository;
        }

        public Task<List<TamanhoBebida>> ListarAsync()
        {
            return _tamanhoBebidaRepository.ListarAsync();
        }

        public Task<TamanhoBebida?> BuscarPorIdAsync(int id)
        {
            return _tamanhoBebidaRepository.BuscarPorIdAsync(id);
        }

        public async Task<TamanhoBebida> CadastrarAsync(TamanhoBebidaCadastroDTO dto)
        {
            Validar(dto);
            var tamanhoBebida = new TamanhoBebida
            {
                Descricao = dto.Descricao,
                Acrescimo = dto.Acrescimo
            };
            await _tamanhoBebidaRepository.CadastrarAsync(tamanhoBebida);
            return tamanhoBebida;
        }

        public async Task<bool> AtualizarAsync(int id, TamanhoBebidaCadastroDTO dto)
        {
            var tamanhoBebida = await _tamanhoBebidaRepository.BuscarPorIdAsync(id);
            if (tamanhoBebida == null)
            {
                return false;
            }
            Validar(dto);
            tamanhoBebida.Descricao = dto.Descricao;
            tamanhoBebida.Acrescimo = dto.Acrescimo;
            await _tamanhoBebidaRepository.SalvarAsync();
            return true;
        }

        public async Task<bool> ExcluirAsync(int id)
        {
            var tamanhoBebida = await _tamanhoBebidaRepository.BuscarPorIdAsync(id);
            if (tamanhoBebida == null)
            {
                return false;
            }
            await _tamanhoBebidaRepository.ExcluirAsync(tamanhoBebida);
            return true;
        }

        private static void Validar(TamanhoBebidaCadastroDTO dto)
        {
            dto.Descricao = CatalogoValidacao.Texto(dto.Descricao, "Descricao", 3, 20);
            CatalogoValidacao.Preco(dto.Acrescimo, 0m, 99999999.99m);
        }
    }
}
