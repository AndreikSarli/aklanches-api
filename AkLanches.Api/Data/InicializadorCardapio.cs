using AkLanches.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace AkLanches.Api.Data
{
    public class InicializadorCardapio
    {
        private readonly AkLanchesContext _context;

        public InicializadorCardapio(AkLanchesContext context)
        {
            _context = context;
        }

        public async Task InicializarAsync()
        {
            using var transacao = await _context.Database.BeginTransactionAsync();
            var lanche = await ObterCategoriaAsync("Lanche");
            var bebida = await ObterCategoriaAsync("Bebida");
            var produtos = new (string Codigo, string Nome, decimal Preco, Categoria Categoria)[]
            {
                ("LAN-101", "X-Burguer", 16m, lanche),
                ("LAN-102", "X-Salada", 18m, lanche),
                ("LAN-103", "X-Bacon", 22m, lanche),
                ("LAN-104", "X-Egg", 20m, lanche),
                ("LAN-105", "X-Frango", 21m, lanche),
                ("LAN-106", "X-Calabresa", 22m, lanche),
                ("BEB-201", "Água Mineral", 3m, bebida),
                ("BEB-202", "Coca-Cola", 5m, bebida),
                ("BEB-203", "Suco Natural", 8m, bebida),
                ("BEB-204", "Sprite", 5m, bebida),
                ("BEB-205", "Guaraná Antarctica", 5m, bebida),
                ("BEB-206", "Fanta Uva", 5m, bebida)
            };

            foreach (var produto in produtos)
            {
                if (await _context.Produtos.AnyAsync(item => item.Codigo == produto.Codigo))
                    continue;

                _context.Produtos.Add(new Produto
                {
                    Codigo = produto.Codigo,
                    Nome = produto.Nome,
                    Preco = produto.Preco,
                    CategoriaId = produto.Categoria.Id
                });
            }

            var adicionais = new (string Nome, decimal Preco)[]
            {
                ("Queijo Extra", 2m), ("Bacon Extra", 3m),
                ("Hambúrguer Extra", 5m), ("Ovo Extra", 2m)
            };
            foreach (var adicional in adicionais)
            {
                if (!await _context.Adicionais.AnyAsync(item => item.Nome == adicional.Nome))
                    _context.Adicionais.Add(new Adicional { Nome = adicional.Nome, Preco = adicional.Preco });
            }

            var tamanhos = new (string Descricao, decimal Acrescimo)[]
            {
                ("300 ml", 0m), ("500 ml", 1.50m), ("700 ml", 2.50m)
            };
            foreach (var tamanho in tamanhos)
            {
                if (!await _context.TamanhosBebida.AnyAsync(item => item.Descricao == tamanho.Descricao))
                    _context.TamanhosBebida.Add(new TamanhoBebida { Descricao = tamanho.Descricao, Acrescimo = tamanho.Acrescimo });
            }

            await _context.SaveChangesAsync();
            await transacao.CommitAsync();
        }

        private async Task<Categoria> ObterCategoriaAsync(string nome)
        {
            var existente = await _context.Categorias.OrderBy(item => item.Id).FirstOrDefaultAsync(item => item.Nome == nome);
            if (existente is not null) return existente;

            var categoria = new Categoria { Nome = nome };
            _context.Categorias.Add(categoria);
            await _context.SaveChangesAsync();
            return categoria;
        }
    }
}
