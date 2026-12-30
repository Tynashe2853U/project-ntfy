using ProjectNtfy.Api.Entities;

namespace ProjectNtfy.Api.Services;

public interface IGoogleSheetsService
{
    Task<bool> AppendLeadAsync(Lead lead, CancellationToken cancellationToken = default);
}
