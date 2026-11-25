using AkLanches.Api.Data;
using AkLanches.Api.DTOs;
using AkLanches.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace AkLanches.Api.Services
{
    public class CategoriaService
    {
        private readonly AkLanchesContext _context;

        public CategoriaService(AkLanchesContext context)
        {
            _context = context;
        }

        public async Task<List<Categoria>> ListarAsync()
        {
            return await _context.Categorias.ToListAsync();
        }

        public async Task<Categoria?> BuscarPorIdAsync(int id)
        {
            return await _context.Categorias.FindAsync(id);
        }

        public async Task<Categoria> CadastrarAsync(CategoriaCadastroDTO dto)
        {
            var novaCategoria = new Categoria
            {
                Nome = dto.Nome
            };

            _context.Categorias.Add(novaCategoria);

            await _context.SaveChangesAsync();

            return novaCategoria;
        }

        public async Task<bool> AtualizarAsync(int id, CategoriaCadastroDTO dto)
        {
            var categoriaExistente = await _context.Categorias.FindAsync(id);

            if (categoriaExistente == null)
            {
                return false;
            }

            categoriaExistente.Nome = dto.Nome;

            await _context.SaveChangesAsync();

            return true;
        }

        public async Task<bool> ExcluirAsync(int id)
        {
            var categoriaExistente = await _context.Categorias.FindAsync(id);

            if (categoriaExistente == null)
            {
                return false;
            }

            _context.Categorias.Remove(categoriaExistente);

            await _context.SaveChangesAsync();

            return true;
        }
    }
}