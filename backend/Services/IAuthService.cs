using ProjectNtfy.Api.Dtos;

namespace ProjectNtfy.Api.Services;

public interface IAuthService
{
    Task<LoginResponse?> AuthenticateAsync(LoginRequest request, CancellationToken cancellationToken = default);
}
