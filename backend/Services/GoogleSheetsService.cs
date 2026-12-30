using System.Globalization;
using Google.Apis.Auth.OAuth2;
using Google.Apis.Services;
using Google.Apis.Sheets.v4;
using Google.Apis.Sheets.v4.Data;
using Microsoft.Extensions.Options;
using ProjectNtfy.Api.Configuration;
using ProjectNtfy.Api.Dtos;
using ProjectNtfy.Api.Entities;

namespace ProjectNtfy.Api.Services;

public sealed class GoogleSheetsService(
    IOptions<GoogleSheetsOptions> sheetsOptions,
    ILogger<GoogleSheetsService> logger) : IGoogleSheetsService
{
    private readonly GoogleSheetsOptions _options = sheetsOptions.Value;

    public async Task<bool> AppendLeadAsync(Lead lead, CancellationToken cancellationToken = default)
    {
        var referenceId = LeadDto.FormatReferenceId(lead.Id);
        var timestamp = lead.CreatedAt.ToUniversalTime().ToString("O", CultureInfo.InvariantCulture);
        var row = new List<object>
        {
            referenceId,
            timestamp,
            lead.FullName,
            lead.Phone,
            lead.Email,
            lead.RequestedAmount,
            lead.Purpose,
            lead.Status.ToString()
        };

        if (string.IsNullOrWhiteSpace(_options.CredentialsJson) ||
            string.IsNullOrWhiteSpace(_options.SheetId))
        {
            logger.LogInformation(
                "[MOCK Google Sheets] Sync skipped (GOOGLE_SHEETS_CREDENTIALS_JSON/GOOGLE_SHEET_ID not configured). " +
                "Tab={TabName} | Row=[{Row}]",
                _options.TabName,
                string.Join(", ", row));
            return false;
        }

        try
        {
            var credential = LoadCredential(_options.CredentialsJson.Trim())
                .CreateScoped(SheetsService.Scope.Spreadsheets);

            using var sheetsService = new SheetsService(new BaseClientService.Initializer
            {
                HttpClientInitializer = credential,
                ApplicationName = "Project NTFY"
            });

            var tabName = string.IsNullOrWhiteSpace(_options.TabName) ? "Leads" : _options.TabName.Trim();
            var range = $"{tabName}!A:H";
            var valueRange = new ValueRange
            {
                Values = [row]
            };

            var appendRequest = sheetsService.Spreadsheets.Values.Append(valueRange, _options.SheetId.Trim(), range);
            appendRequest.ValueInputOption = SpreadsheetsResource.ValuesResource.AppendRequest.ValueInputOptionEnum.USERENTERED;
            appendRequest.InsertDataOption = SpreadsheetsResource.ValuesResource.AppendRequest.InsertDataOptionEnum.INSERTROWS;

            await appendRequest.ExecuteAsync(cancellationToken);

            logger.LogInformation(
                "Lead {LeadId} ({ReferenceId}) synced to Google Sheet {SheetId} ({TabName}).",
                lead.Id,
                referenceId,
                _options.SheetId,
                tabName);

            return true;
        }
        catch (Exception ex)
        {
            logger.LogError(
                ex,
                "Failed to sync lead {LeadId} ({ReferenceId}) to Google Sheets.",
                lead.Id,
                referenceId);
            return false;
        }
    }

    private static GoogleCredential LoadCredential(string credentialsValue)
    {
        if (credentialsValue.StartsWith('{'))
        {
            return CredentialFactory.FromJson<ServiceAccountCredential>(credentialsValue).ToGoogleCredential();
        }

        if (File.Exists(credentialsValue))
        {
            return CredentialFactory.FromFile<ServiceAccountCredential>(credentialsValue).ToGoogleCredential();
        }

        throw new InvalidOperationException(
            "GOOGLE_SHEETS_CREDENTIALS_JSON must be a valid Service Account JSON string or an existing file path.");
    }
}
