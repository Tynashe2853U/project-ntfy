using ProjectNtfy.Api.Entities;

namespace ProjectNtfy.Api.Services;

public interface INtfyService
{
    Task<bool> SendLeadNotificationAsync(Lead lead, CancellationToken cancellationToken = default);
}
