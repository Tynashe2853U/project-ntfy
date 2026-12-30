using System.Globalization;
using System.Net.Http.Headers;
using System.Text;
using Microsoft.Extensions.Options;
using ProjectNtfy.Api.Configuration;
using ProjectNtfy.Api.Dtos;
using ProjectNtfy.Api.Entities;

namespace ProjectNtfy.Api.Services;

public sealed class NtfyService(
    HttpClient httpClient,
    IOptions<NtfyOptions> ntfyOptions,
    IOptions<AppOptions> appOptions,
    ILogger<NtfyService> logger) : INtfyService
{
    private readonly NtfyOptions _ntfy = ntfyOptions.Value;
    private readonly AppOptions _app = appOptions.Value;

    public async Task<bool> SendLeadNotificationAsync(Lead lead, CancellationToken cancellationToken = default)
    {
        var referenceId = LeadDto.FormatReferenceId(lead.Id);
        var formattedAmount = FormatCurrency(lead.RequestedAmount);
        var shortName = FormatShortName(lead.FullName);
        var title = SanitizeHeader($"New Lead: {formattedAmount} - {shortName}");
        var backofficeUrl = $"{_app.BaseUrl.TrimEnd('/')}/admin/leads/{lead.Id}";
        var actionsHeader = BuildActionsHeader(backofficeUrl, lead.Phone);
        var body = BuildMessageBody(lead, referenceId, formattedAmount);

        if (string.IsNullOrWhiteSpace(_ntfy.BaseUrl) ||
            string.IsNullOrWhiteSpace(_ntfy.Topic) ||
            string.Equals(_ntfy.Topic.Trim(), "project-ntfy-leads-change-me", StringComparison.OrdinalIgnoreCase))
        {
            logger.LogInformation(
                "[MOCK ntfy] Notification skipped (NTFY_BASE_URL/NTFY_TOPIC not configured). " +
                "Title={Title} | Priority=high | Tags=moneybag,rotating_light | Actions={Actions} | Body={Body}",
                title,
                actionsHeader,
                body.Replace(Environment.NewLine, " / "));
            return false;
        }

        var endpoint = $"{_ntfy.BaseUrl.TrimEnd('/')}/{Uri.EscapeDataString(_ntfy.Topic.Trim())}";

        try
        {
            using var request = new HttpRequestMessage(HttpMethod.Post, endpoint)
            {
                Content = new StringContent(body, Encoding.UTF8, "text/plain")
            };

            if (!string.IsNullOrWhiteSpace(_ntfy.Token))
            {
                request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _ntfy.Token.Trim());
            }

            request.Headers.TryAddWithoutValidation("Title", title);
            request.Headers.TryAddWithoutValidation("Priority", "high");
            request.Headers.TryAddWithoutValidation("Tags", "moneybag,rotating_light");
            request.Headers.TryAddWithoutValidation("Click", backofficeUrl);
            request.Headers.TryAddWithoutValidation("Actions", actionsHeader);

            using var response = await httpClient.SendAsync(request, cancellationToken);
            if (response.IsSuccessStatusCode)
            {
                logger.LogInformation("ntfy alert delivered for lead {LeadId} ({ReferenceId}).", lead.Id, referenceId);
                return true;
            }

            var errorBody = await response.Content.ReadAsStringAsync(cancellationToken);
            logger.LogWarning(
                "ntfy returned HTTP {StatusCode} for lead {LeadId} ({ReferenceId}): {ErrorBody}",
                (int)response.StatusCode,
                lead.Id,
                referenceId,
                errorBody);
            return false;
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Failed to send ntfy alert for lead {LeadId} ({ReferenceId}).", lead.Id, referenceId);
            return false;
        }
    }

    private static string BuildMessageBody(Lead lead, string referenceId, string formattedAmount)
    {
        var timestamp = lead.CreatedAt.ToUniversalTime().ToString("yyyy-MM-dd HH:mm:ss 'UTC'", CultureInfo.InvariantCulture);
        var sb = new StringBuilder();
        sb.AppendLine($"Ref: {referenceId}");
        sb.AppendLine($"Applicant: {lead.FullName}");
        sb.AppendLine($"Phone: {lead.Phone}");
        sb.AppendLine($"Amount: {formattedAmount} ({lead.Purpose})");
        sb.Append($"Submitted: {timestamp}");
        return sb.ToString();
    }

    private static string BuildActionsHeader(string backofficeUrl, string rawPhone)
    {
        var actions = new List<string>
        {
            $"view, Open Lead, {backofficeUrl}, clear=true"
        };

        var whatsAppNumber = NormalizeWhatsAppNumber(rawPhone);
        if (!string.IsNullOrEmpty(whatsAppNumber))
        {
            actions.Add($"view, WhatsApp, https://wa.me/{whatsAppNumber}");
        }

        var dialablePhone = NormalizeTelNumber(rawPhone);
        if (!string.IsNullOrEmpty(dialablePhone))
        {
            actions.Add($"view, Call, tel:{dialablePhone}");
        }

        return string.Join("; ", actions);
    }

    private static string FormatCurrency(decimal amount) =>
        $"R{amount.ToString("N0", CultureInfo.InvariantCulture)}";

    private static string FormatShortName(string fullName)
    {
        var parts = fullName.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        return parts.Length >= 2 ? $"{parts[0]} {parts[1][0]}." : fullName.Trim();
    }

    private static string NormalizeTelNumber(string phone)
    {
        var chars = phone.Where(c => char.IsDigit(c) || c == '+').ToArray();
        return new string(chars);
    }

    private static string NormalizeWhatsAppNumber(string phone)
    {
        var digits = new string(phone.Where(char.IsDigit).ToArray());
        if (digits.Length == 10 && digits.StartsWith('0'))
        {
            // Default local 10-digit ZA mobile/landline format (e.g. 0821234567 -> 27821234567)
            return "27" + digits[1..];
        }

        return digits;
    }

    private static string SanitizeHeader(string value) =>
        value.Replace('\r', ' ').Replace('\n', ' ').Trim();
}
