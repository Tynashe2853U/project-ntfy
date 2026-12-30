using System.ComponentModel.DataAnnotations;
using ProjectNtfy.Api.Entities;

namespace ProjectNtfy.Api.Dtos;

public sealed record LeadDto(
    Guid Id,
    string ReferenceId,
    string FullName,
    string Phone,
    string Email,
    decimal RequestedAmount,
    string Purpose,
    string? Notes,
    string Status,
    string? AssignedTo,
    string? InternalNotes,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    bool NtfySent,
    bool SheetSynced)
{
    public static string FormatReferenceId(Guid id) =>
        $"NTFY-{id.ToString("N")[..8].ToUpperInvariant()}";

    public static LeadDto FromEntity(Lead lead) => new(
        lead.Id,
        FormatReferenceId(lead.Id),
        lead.FullName,
        lead.Phone,
        lead.Email,
        lead.RequestedAmount,
        lead.Purpose,
        lead.Notes,
        lead.Status.ToString(),
        lead.AssignedTo,
        lead.InternalNotes,
        lead.CreatedAt,
        lead.UpdatedAt,
        lead.NtfySent,
        lead.SheetSynced);
}

public sealed class UpdateLeadRequest
{
    public LeadStatus? Status { get; set; }

    [StringLength(150)]
    public string? AssignedTo { get; set; }

    [StringLength(4000)]
    public string? InternalNotes { get; set; }
}

public sealed class ResyncLeadRequest
{
    public bool? RetryNtfy { get; set; }
    public bool? RetrySheet { get; set; }
}

public sealed record ResyncLeadResponse(
    LeadDto Lead,
    bool NtfyAttempted,
    bool SheetAttempted);

public sealed record PagedLeadsResponse(
    IReadOnlyList<LeadDto> Items,
    int Page,
    int PageSize,
    int TotalCount,
    int TotalPages);

public sealed record LeadStatsResponse(
    int TotalLeads,
    int LeadsToday,
    int ContactedToday,
    decimal TotalRequestedValue,
    double? AverageResponseTimeMinutes,
    Dictionary<string, int> CountsByStatus);
