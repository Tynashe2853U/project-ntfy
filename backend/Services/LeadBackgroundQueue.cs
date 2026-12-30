using System.Threading.Channels;

namespace ProjectNtfy.Api.Services;

/// <summary>
/// Separate unbounded channels for ntfy and Google Sheets so a slow or failing
/// Google Sheets API call never delays instant ntfy alerts or form submissions.
/// </summary>
public sealed class LeadBackgroundQueue : ILeadBackgroundQueue
{
    private readonly Channel<Guid> _ntfyChannel = Channel.CreateUnbounded<Guid>(
        new UnboundedChannelOptions { SingleReader = true, SingleWriter = false });

    private readonly Channel<Guid> _sheetChannel = Channel.CreateUnbounded<Guid>(
        new UnboundedChannelOptions { SingleReader = true, SingleWriter = false });

    public ValueTask EnqueueNtfyAsync(Guid leadId, CancellationToken cancellationToken = default) =>
        _ntfyChannel.Writer.WriteAsync(leadId, cancellationToken);

    public ValueTask EnqueueSheetSyncAsync(Guid leadId, CancellationToken cancellationToken = default) =>
        _sheetChannel.Writer.WriteAsync(leadId, cancellationToken);

    public IAsyncEnumerable<Guid> ReadNtfyQueueAsync(CancellationToken cancellationToken) =>
        _ntfyChannel.Reader.ReadAllAsync(cancellationToken);

    public IAsyncEnumerable<Guid> ReadSheetSyncQueueAsync(CancellationToken cancellationToken) =>
        _sheetChannel.Reader.ReadAllAsync(cancellationToken);
}
