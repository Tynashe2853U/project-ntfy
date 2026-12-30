using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using ProjectNtfy.Api.Configuration;
using ProjectNtfy.Api.Entities;

namespace ProjectNtfy.Api.Data;

public static class DbInitializer
{
    public static async Task InitializeAsync(IServiceProvider services, CancellationToken cancellationToken = default)
    {
        using var scope = services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var passwordHasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher<AdminUser>>();
        var seedOptions = scope.ServiceProvider.GetRequiredService<IOptions<AdminSeedOptions>>().Value;
        var logger = scope.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger("DbInitializer");

        await db.Database.EnsureCreatedAsync(cancellationToken);

        if (string.IsNullOrWhiteSpace(seedOptions.Email) || string.IsNullOrWhiteSpace(seedOptions.Password))
        {
            logger.LogWarning(
                "ADMIN_SEED_EMAIL or ADMIN_SEED_PASSWORD is not set. Skipping initial admin account seeding.");
            return;
        }

        var normalizedEmail = seedOptions.Email.Trim().ToLowerInvariant();
        var exists = await db.AdminUsers.AnyAsync(u => u.Email.ToLower() == normalizedEmail, cancellationToken);
        if (exists)
        {
            return;
        }

        var admin = new AdminUser
        {
            Id = Guid.NewGuid(),
            Email = seedOptions.Email.Trim(),
            FullName = string.IsNullOrWhiteSpace(seedOptions.FullName) ? "Demo Admin" : seedOptions.FullName.Trim(),
            Role = "Admin",
            IsActive = true,
            CreatedAt = DateTime.UtcNow
        };
        admin.PasswordHash = passwordHasher.HashPassword(admin, seedOptions.Password);

        db.AdminUsers.Add(admin);
        await db.SaveChangesAsync(cancellationToken);

        logger.LogInformation("Seeded initial admin account for {Email}.", admin.Email);
    }
}
