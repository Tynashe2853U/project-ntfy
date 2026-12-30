using System.ComponentModel.DataAnnotations;

namespace ProjectNtfy.Api.Dtos;

public sealed class CreateLeadRequest
{
    [Required(ErrorMessage = "Full name is required.")]
    [StringLength(150, MinimumLength = 2, ErrorMessage = "Full name must be between 2 and 150 characters.")]
    public string FullName { get; set; } = string.Empty;

    [Required(ErrorMessage = "Phone number is required.")]
    [StringLength(40, MinimumLength = 7, ErrorMessage = "Please provide a valid phone number.")]
    public string Phone { get; set; } = string.Empty;

    [Required(ErrorMessage = "Email address is required.")]
    [EmailAddress(ErrorMessage = "Please provide a valid email address.")]
    [StringLength(200)]
    public string Email { get; set; } = string.Empty;

    [Range(100, 100_000_000, ErrorMessage = "Requested amount must be between 100 and 100,000,000.")]
    public decimal RequestedAmount { get; set; }

    [Required(ErrorMessage = "Loan purpose is required.")]
    [StringLength(150, MinimumLength = 2)]
    public string Purpose { get; set; } = string.Empty;

    [StringLength(2000)]
    public string? Notes { get; set; }

    /// <summary>
    /// Honeypot anti-spam field. Legitimate users leave this empty; bots filling it are rejected.
    /// </summary>
    public string? Website { get; set; }
}

public sealed record CreateLeadResponse(
    Guid Id,
    string ReferenceId,
    string Status,
    DateTime CreatedAt,
    string Message);
