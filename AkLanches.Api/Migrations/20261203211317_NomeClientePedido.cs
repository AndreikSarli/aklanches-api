using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace AkLanches.Api.Migrations
{
    /// <inheritdoc />
    public partial class NomeClientePedido : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "nome_cliente",
                table: "pedidos",
                type: "varchar(100)",
                maxLength: 100,
                nullable: true,
                collation: "utf8mb4_0900_ai_ci")
                .Annotation("MySql:CharSet", "utf8mb4");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "nome_cliente",
                table: "pedidos");
        }
    }
}
