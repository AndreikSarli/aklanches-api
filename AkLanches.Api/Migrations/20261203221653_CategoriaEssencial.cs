using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace AkLanches.Api.Migrations
{
    /// <inheritdoc />
    public partial class CategoriaEssencial : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "essencial",
                table: "categorias",
                type: "tinyint(1)",
                nullable: false,
                defaultValue: false);

            migrationBuilder.Sql("UPDATE categorias SET essencial = TRUE WHERE LOWER(TRIM(nome)) IN ('lanche', 'bebida')");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "essencial",
                table: "categorias");
        }
    }
}
