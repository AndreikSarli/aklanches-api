using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace AkLanches.Api.Data
{
    public class AkLanchesContextFactory : IDesignTimeDbContextFactory<AkLanchesContext>
    {
        public AkLanchesContext CreateDbContext(string[] args)
        {
            var configuracao = new ConfigurationBuilder()
                .SetBasePath(Directory.GetCurrentDirectory())
                .AddJsonFile("appsettings.json", optional: true)
                .AddUserSecrets<AkLanchesContextFactory>()
                .AddEnvironmentVariables()
                .Build();
            var conexao = configuracao.GetConnectionString("AkLanches");
            if (string.IsNullOrWhiteSpace(conexao))
            {
                throw new InvalidOperationException("Configure ConnectionStrings:AkLanches para um banco novo.");
            }
            var options = new DbContextOptionsBuilder<AkLanchesContext>()
                .UseMySql(conexao, new MySqlServerVersion(new Version(8, 0, 45)))
                .Options;
            return new AkLanchesContext(options);
        }
    }
}
