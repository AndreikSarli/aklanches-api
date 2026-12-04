using System.Text;
using System.Threading.RateLimiting;
using AkLanches.Api.Data;
using AkLanches.Api.Exceptions;
using AkLanches.Api.Models;
using AkLanches.Api.Repositories;
using AkLanches.Api.Security;
using AkLanches.Api.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi;

namespace AkLanches.Api
{
    public class Program
    {
        public static async Task Main(string[] args)
        {
            var builder = WebApplication.CreateBuilder(args);
            builder.Logging.ClearProviders();
            builder.Logging.AddConsole();
            builder.Services.AddControllers();
            builder.Services.AddProblemDetails();
            builder.Services.AddExceptionHandler<TratamentoExcecoes>();
            builder.Services.AddScoped<ProdutoRepository>();
            builder.Services.AddScoped<CategoriaRepository>();
            builder.Services.AddScoped<AdicionalRepository>();
            builder.Services.AddScoped<TamanhoBebidaRepository>();
            builder.Services.AddScoped<PedidoRepository>();
            builder.Services.AddScoped<UsuarioRepository>();
            builder.Services.AddScoped<ProdutoService>();
            builder.Services.AddScoped<CategoriaService>();
            builder.Services.AddScoped<AdicionalService>();
            builder.Services.AddScoped<TamanhoBebidaService>();
            builder.Services.AddScoped<PedidoService>();
            builder.Services.AddScoped<AutenticacaoService>();
            builder.Services.AddScoped<InicializadorDados>();
            builder.Services.AddScoped<InicializadorCardapio>();
            builder.Services.AddScoped<IPasswordHasher<Usuario>, PasswordHasher<Usuario>>();

            var conexao = builder.Configuration.GetConnectionString("AkLanches");
            if (string.IsNullOrWhiteSpace(conexao))
            {
                throw new InvalidOperationException("Configure ConnectionStrings:AkLanches para um banco novo.");
            }
       
            builder.Services.AddDbContext<AkLanchesContext>(options =>
                options.UseMySql(conexao, new MySqlServerVersion(new Version(8, 0, 45))));

            var jwt = ConfiguracaoJwt.Carregar(builder.Configuration);
            builder.Services.AddSingleton(jwt);
            builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(options =>
            {
                options.IncludeErrorDetails = false;
                options.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuerSigningKey = true,
                    IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.Chave)),
                    ValidateIssuer = true,
                    ValidIssuer = jwt.Emissor,
                    ValidateAudience = true,
                    ValidAudience = jwt.Publico,
                    ValidateLifetime = true,
                    RequireExpirationTime = true,
                    ValidAlgorithms = new[] { SecurityAlgorithms.HmacSha256 },
                    ClockSkew = TimeSpan.FromSeconds(30)
                };
            });
            builder.Services.AddAuthorization();
            builder.Services.AddRateLimiter(options =>
            {
                options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
                options.AddPolicy("login", contexto => RateLimitPartition.GetFixedWindowLimiter(
                    contexto.Connection.RemoteIpAddress?.ToString() ?? "local",
                    _ => new FixedWindowRateLimiterOptions
                    {
                        PermitLimit = 10,
                        Window = TimeSpan.FromMinutes(1),
                        QueueLimit = 0
                    }));
            });

            builder.Services.AddEndpointsApiExplorer();
            builder.Services.AddSwaggerGen(options =>
            {
                options.SwaggerDoc("v1", new OpenApiInfo { Title = "AK Lanches API", Version = "v1" });
                options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
                {
                    Type = SecuritySchemeType.Http,
                    Scheme = "bearer",
                    BearerFormat = "JWT",
                    Description = "Faça login e cole o token no botão Authorize."
                });
                options.AddSecurityRequirement(documento => new OpenApiSecurityRequirement
                {
                    [new OpenApiSecuritySchemeReference("Bearer", documento)] = new List<string>()
                });
                options.OperationFilter<OperacaoAnonimaSwagger>();
            });

            var app = builder.Build();
            var inicializarUsuarios = args.Contains("--inicializar-usuarios");
            var inicializarCardapio = args.Contains("--inicializar-cardapio");
            if (inicializarUsuarios || inicializarCardapio)
            {
                using var escopo = app.Services.CreateScope();
                if (inicializarUsuarios)
                    await escopo.ServiceProvider.GetRequiredService<InicializadorDados>().InicializarAsync();
                if (inicializarCardapio)
                    await escopo.ServiceProvider.GetRequiredService<InicializadorCardapio>().InicializarAsync();
                return;
            }

            app.UseExceptionHandler();
            app.UseStatusCodePages();
            if (!app.Environment.IsDevelopment())
            {
                app.UseHsts();
            }
            app.UseHttpsRedirection();
            app.UseDefaultFiles();
            app.UseStaticFiles();
            app.UseRouting();
            app.UseAuthentication();
            app.UseRateLimiter();
            app.UseAuthorization();
            if (app.Environment.IsDevelopment())
            {
                app.UseSwagger();
                app.UseSwaggerUI();
            }
            app.MapControllers();
            await app.RunAsync();
        }
    }
}
