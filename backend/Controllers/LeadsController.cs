using System.Globalization;
using System.Text;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using ProjectNtfy.Api.Data;
using ProjectNtfy.Api.Dtos;
using ProjectNtfy.Api.Entities;
using ProjectNtfy.Api.Services;

namespace ProjectNtfy.Api.Controllers;

[ApiController]
[Route("api/leads")]
public sealed class LeadsController(
    AppDbContext dbContext,
    ILeadBackgroundQueue backgroundQueue,
    INtfyService ntfyService,
    IGoogleSheetsService googleSheetsService,
    ILogger<LeadsController> logger) : ControllerBase
{
    [HttpPost]
    [AllowAnonymous]
    [EnableRateLimiting("LeadSubmission")]
    [ProducesResponseType<CreateLeadResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> CreateLead([FromBody] CreateLeadRequest request, CancellationToken cancellationToken)
    {
        // Honeypot check: reject automated bot submissions before saving or notifying
        if (!string.IsNullOrWhiteSpace(request.Website))
        {
            logger.LogWarning("Rejected suspected spam submission via honeypot field from IP {RemoteIp}.",
                HttpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown");
            return BadRequest(new { error = "Submission could not be processed." });
        }

        var now = DateTime.UtcNow;
        var lead = new Lead
        {
            Id = Guid.NewGuid(),
            FullName = request.FullName.Trim(),
            Phone = request.Phone.Trim(),
            Email = request.Email.Trim(),
            RequestedAmount = request.RequestedAmount,
            Purpose = request.Purpose.Trim(),
            Notes = string.IsNullOrWhiteSpace(request.Notes) ? null : request.Notes.Trim(),
            Status = LeadStatus.New,
            CreatedAt = now,
            UpdatedAt = now,
            NtfySent = false,
            SheetSynced = false
        };

        dbContext.Leads.Add(lead);
        await dbContext.SaveChangesAsync(cancellationToken);

        // Dispatch ntfy alert and Google Sheets backup independently on background channels
        await backgroundQueue.EnqueueNtfyAsync(lead.Id, cancellationToken);
        await backgroundQueue.EnqueueSheetSyncAsync(lead.Id, cancellationToken);

        var response = new CreateLeadResponse(
            lead.Id,
            LeadDto.FormatReferenceId(lead.Id),
            lead.Status.ToString(),
            lead.CreatedAt,
            "Your loan inquiry has been received. An agent will contact you shortly.");

        return CreatedAtAction(nameof(GetLeadById), new { id = lead.Id }, response);
    }

    [HttpGet]
    [Authorize]
    [ProducesResponseType<PagedLeadsResponse>(StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedLeadsResponse>> GetLeads(
        [FromQuery] LeadStatus? status,
        [FromQuery] string? search,
        [FromQuery] DateTime? fromDate,
        [FromQuery] DateTime? toDate,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);

        var query = ApplyFilters(dbContext.Leads.AsNoTracking(), status, search, fromDate, toDate);

        var totalCount = await query.CountAsync(cancellationToken);
        var items = await query
            .OrderByDescending(l => l.CreatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(l => LeadDto.FromEntity(l))
            .ToListAsync(cancellationToken);

        var totalPages = totalCount == 0 ? 0 : (int)Math.Ceiling(totalCount / (double)pageSize);

        return Ok(new PagedLeadsResponse(items, page, pageSize, totalCount, totalPages));
    }

    [HttpGet("stats")]
    [Authorize]
    [ProducesResponseType<LeadStatsResponse>(StatusCodes.Status200OK)]
    public async Task<ActionResult<LeadStatsResponse>> GetStats(CancellationToken cancellationToken)
    {
        var todayUtc = DateTime.UtcNow.Date;

        var rows = await dbContext.Leads
            .AsNoTracking()
            .Select(l => new { l.Status, l.RequestedAmount, l.CreatedAt, l.UpdatedAt })
            .ToListAsync(cancellationToken);

        var countsByStatus = Enum.GetNames<LeadStatus>()
            .ToDictionary(name => name, _ => 0);

        foreach (var row in rows)
        {
            var key = row.Status.ToString();
            countsByStatus[key] = countsByStatus.GetValueOrDefault(key) + 1;
        }

        var leadsToday = rows.Count(r => r.CreatedAt >= todayUtc);
        var contactedToday = rows.Count(r => r.Status != LeadStatus.New && r.UpdatedAt >= todayUtc);
        var totalRequestedValue = rows.Sum(r => r.RequestedAmount);

        // Placeholder average response time: average minutes between CreatedAt and UpdatedAt for non-New leads
        var contactedDurations = rows
            .Where(r => r.Status != LeadStatus.New && r.UpdatedAt >= r.CreatedAt)
            .Select(r => (r.UpdatedAt - r.CreatedAt).TotalMinutes)
            .ToList();

        double? averageResponseTimeMinutes = contactedDurations.Count > 0
            ? Math.Round(contactedDurations.Average(), 1)
            : null;

        return Ok(new LeadStatsResponse(
            rows.Count,
            leadsToday,
            contactedToday,
            totalRequestedValue,
            averageResponseTimeMinutes,
            countsByStatus));
    }

    [HttpGet("export")]
    [Authorize]
    public async Task<IActionResult> ExportLeads(
        [FromQuery] LeadStatus? status,
        [FromQuery] string? search,
        [FromQuery] DateTime? fromDate,
        [FromQuery] DateTime? toDate,
        CancellationToken cancellationToken = default)
    {
        var leads = await ApplyFilters(dbContext.Leads.AsNoTracking(), status, search, fromDate, toDate)
            .OrderByDescending(l => l.CreatedAt)
            .ToListAsync(cancellationToken);

        var sb = new StringBuilder();
        sb.AppendLine("ReferenceId,CreatedAtUtc,FullName,Phone,Email,RequestedAmount,Purpose,Status,AssignedTo,Notes,InternalNotes,NtfySent,SheetSynced");

        foreach (var lead in leads)
        {
            var fields = new[]
            {
                LeadDto.FormatReferenceId(lead.Id),
                lead.CreatedAt.ToUniversalTime().ToString("O", CultureInfo.InvariantCulture),
                lead.FullName,
                lead.Phone,
                lead.Email,
                lead.RequestedAmount.ToString("F2", CultureInfo.InvariantCulture),
                lead.Purpose,
                lead.Status.ToString(),
                lead.AssignedTo ?? string.Empty,
                lead.Notes ?? string.Empty,
                lead.InternalNotes ?? string.Empty,
                lead.NtfySent ? "true" : "false",
                lead.SheetSynced ? "true" : "false"
            };

            sb.AppendLine(string.Join(",", fields.Select(EscapeCsv)));
        }

        var bytes = Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(sb.ToString())).ToArray();
        var fileName = $"leads-export-{DateTime.UtcNow:yyyyMMdd-HHmmss}.csv";
        return File(bytes, "text/csv; charset=utf-8", fileName);
    }

    [HttpGet("{id:guid}")]
    [Authorize]
    [ProducesResponseType<LeadDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<LeadDto>> GetLeadById(Guid id, CancellationToken cancellationToken)
    {
        var lead = await dbContext.Leads.AsNoTracking().FirstOrDefaultAsync(l => l.Id == id, cancellationToken);
        if (lead is null)
        {
            return NotFound(new { error = "Lead not found." });
        }

        return Ok(LeadDto.FromEntity(lead));
    }

    [HttpPatch("{id:guid}")]
    [Authorize]
    [ProducesResponseType<LeadDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<LeadDto>> UpdateLead(
        Guid id,
        [FromBody] UpdateLeadRequest request,
        CancellationToken cancellationToken)
    {
        var lead = await dbContext.Leads.FirstOrDefaultAsync(l => l.Id == id, cancellationToken);
        if (lead is null)
        {
            return NotFound(new { error = "Lead not found." });
        }

        if (request.Status.HasValue)
        {
            lead.Status = request.Status.Value;
        }

        if (request.AssignedTo is not null)
        {
            lead.AssignedTo = string.IsNullOrWhiteSpace(request.AssignedTo) ? null : request.AssignedTo.Trim();
        }

        if (request.InternalNotes is not null)
        {
            lead.InternalNotes = string.IsNullOrWhiteSpace(request.InternalNotes) ? null : request.InternalNotes.Trim();
        }

        lead.UpdatedAt = DateTime.UtcNow;
        await dbContext.SaveChangesAsync(cancellationToken);

        return Ok(LeadDto.FromEntity(lead));
    }

    [HttpPost("{id:guid}/resync")]
    [Authorize]
    [ProducesResponseType<ResyncLeadResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ResyncLeadResponse>> ResyncLead(
        Guid id,
        [FromBody] ResyncLeadRequest? request,
        CancellationToken cancellationToken)
    {
        var lead = await dbContext.Leads.FirstOrDefaultAsync(l => l.Id == id, cancellationToken);
        if (lead is null)
        {
            return NotFound(new { error = "Lead not found." });
        }

        var retryNtfy = request?.RetryNtfy ?? !lead.NtfySent;
        var retrySheet = request?.RetrySheet ?? !lead.SheetSynced;

        if (retryNtfy)
        {
            lead.NtfySent = await ntfyService.SendLeadNotificationAsync(lead, cancellationToken);
        }

        if (retrySheet)
        {
            lead.SheetSynced = await googleSheetsService.AppendLeadAsync(lead, cancellationToken);
        }

        if (retryNtfy || retrySheet)
        {
            lead.UpdatedAt = DateTime.UtcNow;
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        return Ok(new ResyncLeadResponse(LeadDto.FromEntity(lead), retryNtfy, retrySheet));
    }

    private static IQueryable<Lead> ApplyFilters(
        IQueryable<Lead> query,
        LeadStatus? status,
        string? search,
        DateTime? fromDate,
        DateTime? toDate)
    {
        if (status.HasValue)
        {
            query = query.Where(l => l.Status == status.Value);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(l =>
                l.FullName.ToLower().Contains(term) ||
                l.Phone.ToLower().Contains(term) ||
                l.Email.ToLower().Contains(term));
        }

        if (fromDate.HasValue)
        {
            var fromUtc = fromDate.Value.Kind == DateTimeKind.Unspecified
                ? DateTime.SpecifyKind(fromDate.Value, DateTimeKind.Utc)
                : fromDate.Value.ToUniversalTime();
            query = query.Where(l => l.CreatedAt >= fromUtc);
        }

        if (toDate.HasValue)
        {
            var toUtc = toDate.Value.Kind == DateTimeKind.Unspecified
                ? DateTime.SpecifyKind(toDate.Value, DateTimeKind.Utc)
                : toDate.Value.ToUniversalTime();

            // If caller passed a date-only midnight value, include the entire day
            if (toUtc.TimeOfDay == TimeSpan.Zero)
            {
                toUtc = toUtc.AddDays(1).AddTicks(-1);
            }

            query = query.Where(l => l.CreatedAt <= toUtc);
        }

        return query;
    }

    private static string EscapeCsv(string value)
    {
        if (string.IsNullOrEmpty(value))
        {
            return string.Empty;
        }

        // Prevent CSV formula injection when opened in Excel / Google Sheets
        if (value[0] is '=' or '+' or '-' or '@')
        {
            value = "'" + value;
        }

        if (value.Contains(',') || value.Contains('"') || value.Contains('\n') || value.Contains('\r'))
        {
            return $"\"{value.Replace("\"", "\"\"")}\"";
        }

        return value;
    }
}
