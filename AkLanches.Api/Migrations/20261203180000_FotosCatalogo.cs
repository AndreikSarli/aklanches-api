using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace AkLanches.Api.Migrations
{
    public partial class FotosCatalogo : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<byte[]>(
                name: "foto",
                table: "produtos",
                type: "mediumblob",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "foto_original",
                table: "produtos",
                type: "varchar(40)",
                maxLength: 40,
                nullable: true);

            migrationBuilder.AddColumn<byte[]>(
                name: "foto",
                table: "adicionais",
                type: "mediumblob",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "foto_original",
                table: "adicionais",
                type: "varchar(40)",
                maxLength: 40,
                nullable: true);

            // Preserva as imagens já exibidas pelo cardápio, sem alterar preços ou nomes.
            migrationBuilder.Sql("""
                UPDATE `produtos`
                SET foto_original = CASE LOWER(TRIM(nome))
                    WHEN 'x-burguer' THEN 'x-burguer'
                    WHEN 'x-salada' THEN 'x-salada'
                    WHEN 'x-bacon' THEN 'x-bacon'
                    WHEN 'x-egg' THEN 'x-egg'
                    WHEN 'x-frango' THEN 'x-frango'
                    WHEN 'x-calabresa' THEN 'x-calabresa'
                    WHEN 'coca-cola' THEN 'coca-cola'
                    WHEN 'suco de laranja' THEN 'suco de laranja'
                    WHEN 'suco natural' THEN 'suco natural'
                    WHEN 'agua mineral' THEN 'agua mineral'
                    WHEN 'sprite' THEN 'sprite'
                    WHEN 'guarana antarctica' THEN 'guarana antarctica'
                    WHEN 'fanta uva' THEN 'fanta uva'
                    ELSE NULL
                END
                """);

            migrationBuilder.Sql("""
                UPDATE `adicionais`
                SET foto_original = CASE LOWER(TRIM(nome))
                    WHEN 'queijo extra' THEN 'queijo extra'
                    WHEN 'bacon extra' THEN 'bacon extra'
                    WHEN 'hamburguer extra' THEN 'hamburguer extra'
                    WHEN 'ovo extra' THEN 'ovo extra'
                    ELSE NULL
                END
                """);
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(name: "foto", table: "produtos");
            migrationBuilder.DropColumn(name: "foto_original", table: "produtos");
            migrationBuilder.DropColumn(name: "foto", table: "adicionais");
            migrationBuilder.DropColumn(name: "foto_original", table: "adicionais");
        }
    }
}
