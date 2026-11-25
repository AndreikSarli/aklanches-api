using AkLanches.Api.Data;
using AkLanches.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace AkLanches.Api
{
    public class Program
    {
        public static void Main(string[] args)
        {
            var builder = WebApplication.CreateBuilder(args);

            // Add services to the container.

            builder.Services.AddControllers();
            builder.Services.AddScoped<ProdutoService>();
            builder.Services.AddScoped<CategoriaService>();

            builder.Services.AddDbContext<AkLanchesContext>(options =>
            {
                options.UseMySql(
                    builder.Configuration.GetConnectionString("AkLanches"),
                    ServerVersion.AutoDetect(
                        builder.Configuration.GetConnectionString("AkLanches")
                    )
                );
            });

            builder.Services.AddEndpointsApiExplorer();
            builder.Services.AddSwaggerGen();

            var app = builder.Build();

            if (app.Environment.IsDevelopment())
            {
                app.UseSwagger();
                app.UseSwaggerUI();
            }

            app.UseHttpsRedirection();

            app.UseAuthorization();


            app.MapControllers();

            app.Run();
        }
    }
}
