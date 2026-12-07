using Microsoft.EntityFrameworkCore;
using StageTrack.Api.Models;

namespace StageTrack.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<JobApplication> Applications => Set<JobApplication>();
    public DbSet<StatusChange> StatusChanges => Set<StatusChange>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<JobApplication>(e =>
        {
            e.ToTable("applications");
            e.Property(a => a.Company).HasMaxLength(120).IsRequired();
            e.Property(a => a.Position).HasMaxLength(160).IsRequired();
            e.Property(a => a.Location).HasMaxLength(120);
            e.Property(a => a.Source).HasMaxLength(80);
            e.Property(a => a.PostingUrl).HasMaxLength(500);
            e.Property(a => a.Notes).HasMaxLength(4000);
            e.Property(a => a.Status).HasConversion<string>().HasMaxLength(20);
            e.Property(a => a.WorkMode).HasConversion<string>().HasMaxLength(20);
            e.HasIndex(a => a.Status);
            e.HasMany(a => a.History)
             .WithOne()
             .HasForeignKey(h => h.JobApplicationId)
             .OnDelete(DeleteBehavior.Cascade);
        });

        b.Entity<StatusChange>(e =>
        {
            e.ToTable("status_changes");
            e.Property(h => h.From).HasConversion<string>().HasMaxLength(20);
            e.Property(h => h.To).HasConversion<string>().HasMaxLength(20);
        });
    }
}
