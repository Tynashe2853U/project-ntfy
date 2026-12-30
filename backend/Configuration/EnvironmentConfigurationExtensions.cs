using Microsoft.Extensions.Configuration;

namespace ProjectNtfy.Api.Configuration;

public static class EnvironmentConfigurationExtensions
{
    private static readonly Dictionary<string, string> EnvVarToConfigMap = new(StringComparer.OrdinalIgnoreCase)
    {
        ["DATABASE_CONNECTION_STRING"] = "ConnectionStrings:DefaultConnection",
        ["APP_BASE_URL"] = "App:BaseUrl",
        ["NTFY_BASE_URL"] = "Ntfy:BaseUrl",
        ["NTFY_TOPIC"] = "Ntfy:Topic",
        ["NTFY_TOKEN"] = "Ntfy:Token",
        ["GOOGLE_SHEETS_CREDENTIALS_JSON"] = "GoogleSheets:CredentialsJson",
        ["GOOGLE_SHEET_ID"] = "GoogleSheets:SheetId",
        ["GOOGLE_SHEET_TAB_NAME"] = "GoogleSheets:TabName",
        ["JWT_SECRET"] = "Jwt:Secret",
        ["JWT_ISSUER"] = "Jwt:Issuer",
        ["JWT_AUDIENCE"] = "Jwt:Audience",
        ["JWT_EXPIRY_MINUTES"] = "Jwt:ExpiryMinutes",
        ["ADMIN_SEED_EMAIL"] = "AdminSeed:Email",
        ["ADMIN_SEED_PASSWORD"] = "AdminSeed:Password",
        ["ADMIN_SEED_NAME"] = "AdminSeed:FullName"
    };

    /// <summary>
    /// Loads optional .env files (repo root and backend folder) and maps flat environment
    /// variables (e.g. NTFY_BASE_URL, JWT_SECRET) into structured IConfiguration keys.
    /// Real process environment variables always take precedence over .env file values.
    /// </summary>
    public static IConfigurationBuilder AddProjectNtfyEnvironment(this IConfigurationBuilder builder, string contentRootPath)
    {
        var values = new Dictionary<string, string?>(StringComparer.OrdinalIgnoreCase);

        var candidateEnvFiles = new[]
        {
            Path.GetFullPath(Path.Combine(contentRootPath, "..", ".env")),
            Path.Combine(contentRootPath, ".env")
        };

        foreach (var filePath in candidateEnvFiles)
        {
            if (!File.Exists(filePath))
            {
                continue;
            }

            foreach (var rawLine in File.ReadAllLines(filePath))
            {
                var line = rawLine.Trim();
                if (string.IsNullOrWhiteSpace(line) || line.StartsWith('#'))
                {
                    continue;
                }

                var separatorIndex = line.IndexOf('=');
                if (separatorIndex <= 0)
                {
                    continue;
                }

                var key = line[..separatorIndex].Trim();
                var value = line[(separatorIndex + 1)..].Trim().Trim('"');

                if (EnvVarToConfigMap.TryGetValue(key, out var configKey))
                {
                    values[configKey] = value;
                }
            }
        }

        foreach (var (envKey, configKey) in EnvVarToConfigMap)
        {
            var envValue = Environment.GetEnvironmentVariable(envKey);
            if (!string.IsNullOrEmpty(envValue))
            {
                values[configKey] = envValue;
            }
        }

        if (values.Count > 0)
        {
            builder.AddInMemoryCollection(values);
        }

        return builder;
    }
}
