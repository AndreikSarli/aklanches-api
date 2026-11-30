namespace AkLanches.Api.Exceptions
{
    public class RegraNegocioException : Exception
    {
        public int Status { get; }

        public RegraNegocioException(int status, string mensagem) : base(mensagem)
        {
            Status = status;
        }
    }
}
