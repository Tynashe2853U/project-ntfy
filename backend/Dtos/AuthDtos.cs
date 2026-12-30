using System.ComponentModel.DataAnnotations;

namespace ProjectNtfy.Api.Dtos;

public sealed class LoginRequest
{
    [Required]
    [EmailAddress]
    public string Email { get; set; } = string.Empty;

    [Required]
    public string Password { get; set; } = string.Empty;
}

public sealed record AdminUserDto(
    Guid Id,
    string Email,
    string FullName,
    string Role);

public sealed record LoginResponse(
    string Token,
    DateTime ExpiresAtUtc,
    AdminUserDto User);
