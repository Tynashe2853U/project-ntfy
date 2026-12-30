using Microsoft.EntityFrameworkCore;
using ProjectNtfy.Api.Entities;

namespace ProjectNtfy.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Lead> Leads => Set<Lead>();

    public DbSet<AdminUser> AdminUsers => Set<AdminUser>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<Lead>(entity =>
        {
            entity.ToTable("Leads");
            entity.HasKey(l => l.Id);

            entity.Property(l => l.FullName)
                .IsRequired()
                .HasMaxLength(150);

            entity.Property(l => l.Phone)
                .IsRequired()
                .HasMaxLength(40);

            entity.Property(l => l.Email)
                .IsRequired()
                .HasMaxLength(200);

            entity.Property(l => l.RequestedAmount)
                .HasPrecision(18, 2);

            entity.Property(l => l.Purpose)
                .IsRequired()
                .HasMaxLength(150);

            entity.Property(l => l.Notes)
                .HasMaxLength(2000);

            entity.Property(l => l.Status)
                .IsRequired()
                .HasConversion<string>()
                .HasMaxLength(32);

            entity.Property(l => l.AssignedTo)
                .HasMaxLength(150);

            entity.Property(l => l.InternalNotes)
                .HasMaxLength(4000);

            entity.Property(l => l.CreatedAt)
                .IsRequired();

            entity.Property(l => l.UpdatedAt)
                .IsRequired();

            entity.Property(l => l.NtfySent)
                .HasDefaultValue(false);

            entity.Property(l => l.SheetSynced)
                .HasDefaultValue(false);

            entity.HasIndex(l => l.Status);
            entity.HasIndex(l => l.CreatedAt);
            entity.HasIndex(l => l.Email);
            entity.HasIndex(l => l.Phone);
        });

        modelBuilder.Entity<AdminUser>(entity =>
        {
            entity.ToTable("AdminUsers");
            entity.HasKey(u => u.Id);

            entity.Property(u => u.Email)
                .IsRequired()
                .HasMaxLength(200);

            entity.Property(u => u.FullName)
                .IsRequired()
                .HasMaxLength(150);

            entity.Property(u => u.PasswordHash)
                .IsRequired()
                .HasMaxLength(500);

            entity.Property(u => u.Role)
                .IsRequired()
                .HasMaxLength(50)
                .HasDefaultValue("Admin");

            entity.Property(u => u.IsActive)
                .HasDefaultValue(true);

            entity.Property(u => u.CreatedAt)
                .IsRequired();

            entity.HasIndex(u => u.Email)
                .IsUnique();
        });
    }
}
