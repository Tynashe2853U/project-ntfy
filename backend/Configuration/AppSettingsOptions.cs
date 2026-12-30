namespace ProjectNtfy.Api.Configuration;

public sealed class AppOptions
{
    public string BaseUrl { get; set; } = "http://localhost:5173";
}

public sealed class NtfyOptions
{
    public string BaseUrl { get; set; } = "https://ntfy.sh";
    public string Topic { get; set; } = string.Empty;
    public string? Token { get; set; }
}

public sealed class GoogleSheetsOptions
{
    public string? CredentialsJson { get; set; }
    public string? SheetId { get; set; }
    public string TabName { get; set; } = "Leads";
}

public sealed class JwtOptions
{
    public string Secret { get; set; } = string.Empty;
    public string Issuer { get; set; } = "ProjectNtfy";
    public string Audience { get; set; } = "ProjectNtfy.Backoffice";
    public int ExpiryMinutes { get; set; } = 480;
}

public sealed class AdminSeedOptions
{
    public string? Email { get; set; }
    public string? Password { get; set; }
    public string FullName { get; set; } = "Demo Admin";
}
