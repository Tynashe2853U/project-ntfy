namespace ProjectNtfy.Api.Services;

public interface ILeadBackgroundQueue
{
    ValueTask EnqueueNtfyAsync(Guid leadId, CancellationToken cancellationToken = default);
    ValueTask EnqueueSheetSyncAsync(Guid leadId, CancellationToken cancellationToken = default);
    IAsyncEnumerable<Guid> ReadNtfyQueueAsync(CancellationToken cancellationToken);
    IAsyncEnumerable<Guid> ReadSheetSyncQueueAsync(CancellationToken cancellationToken);
}
