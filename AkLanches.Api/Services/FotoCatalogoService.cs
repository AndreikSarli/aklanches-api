using AkLanches.Api.Exceptions;
using SkiaSharp;

namespace AkLanches.Api.Services
{
    public static class FotoCatalogoService
    {
        private const int LimiteArquivo = 5 * 1024 * 1024;
        private const int LimiteDimensao = 4096;
        private const int DimensaoFinal = 640;
        private const int LimiteFinal = 512 * 1024;

        public static byte[]? Preparar(byte[]? arquivo)
        {
            if (arquivo is null)
                return null;

            if (arquivo.Length == 0 || arquivo.Length > LimiteArquivo)
                throw new RegraNegocioException(400, "Selecione uma foto de até 5 MB.");

            using var dados = new MemoryStream(arquivo, writable: false);
            using var codec = SKCodec.Create(dados);
            if (codec is null ||
                codec.EncodedFormat is not (SKEncodedImageFormat.Jpeg or SKEncodedImageFormat.Png or SKEncodedImageFormat.Webp))
                throw new RegraNegocioException(400, "A foto deve ser JPG, PNG ou WebP válido.");

            var tamanho = codec.Info;
            if (tamanho.Width < 1 || tamanho.Height < 1 ||
                tamanho.Width > LimiteDimensao || tamanho.Height > LimiteDimensao ||
                (long)tamanho.Width * tamanho.Height > 16_000_000 || codec.FrameCount > 1)
                throw new RegraNegocioException(400, "Use uma imagem estática de até 4096 × 4096 pixels (16 megapixels).");

            var formato = new SKImageInfo(tamanho.Width, tamanho.Height, SKColorType.Rgba8888, SKAlphaType.Premul);
            using var imagem = new SKBitmap(formato);
            if (imagem.GetPixels() == IntPtr.Zero ||
                codec.GetPixels(formato, imagem.GetPixels()) != SKCodecResult.Success)
                throw new RegraNegocioException(400, "Não foi possível decodificar a foto.");

            var escala = Math.Min(1d, DimensaoFinal / (double)Math.Max(imagem.Width, imagem.Height));
            var largura = Math.Max(1, (int)Math.Round(imagem.Width * escala));
            var altura = Math.Max(1, (int)Math.Round(imagem.Height * escala));
            using var reduzida = imagem.Resize(
                new SKImageInfo(largura, altura, SKColorType.Rgba8888, SKAlphaType.Premul),
                new SKSamplingOptions(SKFilterMode.Linear, SKMipmapMode.None));
            if (reduzida is null)
                throw new RegraNegocioException(400, "Não foi possível redimensionar a foto.");

            // A recodificação descarta dados e metadados do arquivo original.
            using var webp = reduzida.Encode(SKEncodedImageFormat.Webp, 82);
            if (webp is null || webp.Size == 0 || webp.Size > LimiteFinal)
                throw new RegraNegocioException(400, "Não foi possível otimizar a foto. Escolha outra imagem.");

            return webp.ToArray();
        }
    }
}
