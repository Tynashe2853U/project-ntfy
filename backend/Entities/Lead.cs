namespace ProjectNtfy.Api.Entities;

public class Lead
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public string FullName { get; set; } = string.Empty;

    public string Phone { get; set; } = string.Empty;

    public string Email { get; set; } = string.Empty;

    public decimal RequestedAmount { get; set; }

    public string Purpose { get; set; } = string.Empty;

    public string? Notes { get; set; }

    public LeadStatus Status { get; set; } = LeadStatus.New;

    public string? AssignedTo { get; set; }

    public string? InternalNotes { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public bool NtfySent { get; set; }

    public bool SheetSynced { get; set; }
}
