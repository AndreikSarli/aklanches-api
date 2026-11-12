using AkLanches.Api.Data;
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

            builder.Services.AddDbContext<AkLanchesContext>(options =>
            {
                options.UseMySql(
                    builder.Configuration.GetConnectionString("AkLanches"),
                    ServerVersion.AutoDetect(
                        builder.Configuration.GetConnectionString("AkLanches")
                    )
                );
            });
            // Learn more about configuring OpenAPI at https://aka.ms/aspnet/openapi
            builder.Services.AddOpenApi();

            var app = builder.Build();

            // Configure the HTTP request pipeline.
            if (app.Environment.IsDevelopment())
            {
                app.MapOpenApi();
            }

            app.UseHttpsRedirection();

            app.UseAuthorization();


            app.MapControllers();

            app.Run();
        }
    }
}
