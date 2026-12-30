using Microsoft.EntityFrameworkCore;
using ProjectNtfy.Api.Data;

namespace ProjectNtfy.Api.Services;

public sealed class NtfyNotificationWorker(
    ILeadBackgroundQueue queue,
    IServiceScopeFactory scopeFactory,
    ILogger<NtfyNotificationWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var leadId in queue.ReadNtfyQueueAsync(stoppingToken))
        {
            try
            {
                using var scope = scopeFactory.CreateScope();
                var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
                var ntfyService = scope.ServiceProvider.GetRequiredService<INtfyService>();

                var lead = await db.Leads.FirstOrDefaultAsync(l => l.Id == leadId, stoppingToken);
                if (lead is null)
                {
                    continue;
                }

                var sent = await ntfyService.SendLeadNotificationAsync(lead, stoppingToken);
                lead.NtfySent = sent;
                lead.UpdatedAt = DateTime.UtcNow;
                await db.SaveChangesAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Unhandled error processing ntfy queue item for lead {LeadId}.", leadId);
            }
        }
    }
}

public sealed class GoogleSheetsSyncWorker(
    ILeadBackgroundQueue queue,
    IServiceScopeFactory scopeFactory,
    ILogger<GoogleSheetsSyncWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var leadId in queue.ReadSheetSyncQueueAsync(stoppingToken))
        {
            try
            {
                using var scope = scopeFactory.CreateScope();
                var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
                var sheetsService = scope.ServiceProvider.GetRequiredService<IGoogleSheetsService>();

                var lead = await db.Leads.FirstOrDefaultAsync(l => l.Id == leadId, stoppingToken);
                if (lead is null)
                {
                    continue;
                }

                var synced = await sheetsService.AppendLeadAsync(lead, stoppingToken);
                lead.SheetSynced = synced;
                lead.UpdatedAt = DateTime.UtcNow;
                await db.SaveChangesAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Unhandled error processing Google Sheets queue item for lead {LeadId}.", leadId);
            }
        }
    }
}
