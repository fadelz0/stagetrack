using Microsoft.EntityFrameworkCore;
using StageTrack.Api.Data;
using StageTrack.Api.Dtos;
using StageTrack.Api.Models;

namespace StageTrack.Api.Services;

public interface IApplicationService
{
    Task<IReadOnlyList<ApplicationResponse>> ListAsync(ApplicationStatus? status, string? search, CancellationToken ct = default);
    Task<ApplicationResponse?> GetAsync(int id, CancellationToken ct = default);
    Task<ApplicationResponse> CreateAsync(CreateApplicationRequest request, CancellationToken ct = default);
    Task<ApplicationResponse?> UpdateAsync(int id, UpdateApplicationRequest request, CancellationToken ct = default);
    Task<ApplicationResponse?> ChangeStatusAsync(int id, ApplicationStatus status, CancellationToken ct = default);
    Task<bool> DeleteAsync(int id, CancellationToken ct = default);
    Task<StatsResponse> GetStatsAsync(int deadlineWindowDays = 14, CancellationToken ct = default);
}

public class ApplicationService(AppDbContext db, TimeProvider clock) : IApplicationService
{
    private DateTime Now => clock.GetUtcNow().UtcDateTime;
    private DateOnly Today => DateOnly.FromDateTime(Now);

    public async Task<IReadOnlyList<ApplicationResponse>> ListAsync(ApplicationStatus? status, string? search, CancellationToken ct = default)
    {
        IQueryable<JobApplication> q = db.Applications.AsNoTracking().Include(a => a.History);
        if (status is not null) q = q.Where(a => a.Status == status);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            q = q.Where(a => a.Company.ToLower().Contains(term)
                          || a.Position.ToLower().Contains(term)
                          || (a.Location != null && a.Location.ToLower().Contains(term)));
        }
        var items = await q.OrderByDescending(a => a.UpdatedAt).ToListAsync(ct);
        return items.Select(ApplicationResponse.From).ToList();
    }

    public async Task<ApplicationResponse?> GetAsync(int id, CancellationToken ct = default)
    {
        var app = await db.Applications.AsNoTracking().Include(a => a.History).FirstOrDefaultAsync(a => a.Id == id, ct);
        return app is null ? null : ApplicationResponse.From(app);
    }

    public async Task<ApplicationResponse> CreateAsync(CreateApplicationRequest r, CancellationToken ct = default)
    {
        var now = Now;
        var app = new JobApplication
        {
            Company = r.Company.Trim(),
            Position = r.Position.Trim(),
            Location = Clean(r.Location),
            WorkMode = r.WorkMode,
            Status = r.Status,
            Source = Clean(r.Source),
            PostingUrl = Clean(r.PostingUrl),
            Notes = Clean(r.Notes),
            AppliedOn = r.AppliedOn ?? (r.Status != ApplicationStatus.Wishlist ? Today : null),
            Deadline = r.Deadline,
            CreatedAt = now,
            UpdatedAt = now,
        };
        app.History.Add(new StatusChange { From = null, To = r.Status, ChangedAt = now });
        db.Applications.Add(app);
        await db.SaveChangesAsync(ct);
        return ApplicationResponse.From(app);
    }

    public async Task<ApplicationResponse?> UpdateAsync(int id, UpdateApplicationRequest r, CancellationToken ct = default)
    {
        var app = await db.Applications.Include(a => a.History).FirstOrDefaultAsync(a => a.Id == id, ct);
        if (app is null) return null;
        app.Company = r.Company.Trim();
        app.Position = r.Position.Trim();
        app.Location = Clean(r.Location);
        app.WorkMode = r.WorkMode;
        app.Source = Clean(r.Source);
        app.PostingUrl = Clean(r.PostingUrl);
        app.Notes = Clean(r.Notes);
        app.AppliedOn = r.AppliedOn;
        app.Deadline = r.Deadline;
        app.UpdatedAt = Now;
        await db.SaveChangesAsync(ct);
        return ApplicationResponse.From(app);
    }

    /// <summary>
    /// Moves an application to another column and records the change.
    /// Moving out of the wishlist stamps the "applied on" date if it was never set.
    /// </summary>
    public async Task<ApplicationResponse?> ChangeStatusAsync(int id, ApplicationStatus status, CancellationToken ct = default)
    {
        var app = await db.Applications.Include(a => a.History).FirstOrDefaultAsync(a => a.Id == id, ct);
        if (app is null) return null;
        if (app.Status == status) return ApplicationResponse.From(app);

        var now = Now;
        var change = new StatusChange { JobApplicationId = app.Id, From = app.Status, To = status, ChangedAt = now };
        app.History.Add(change);
        app.Status = status;
        if (status != ApplicationStatus.Wishlist && app.AppliedOn is null) app.AppliedOn = Today;
        app.UpdatedAt = now;
        await db.SaveChangesAsync(ct);
        return ApplicationResponse.From(app);
    }

    public async Task<bool> DeleteAsync(int id, CancellationToken ct = default)
    {
        var app = await db.Applications.FirstOrDefaultAsync(a => a.Id == id, ct);
        if (app is null) return false;
        db.Applications.Remove(app);
        await db.SaveChangesAsync(ct);
        return true;
    }

    public async Task<StatsResponse> GetStatsAsync(int deadlineWindowDays = 14, CancellationToken ct = default)
    {
        var apps = await db.Applications.AsNoTracking().Include(a => a.History).ToListAsync(ct);
        return StatsCalculator.Compute(apps, Today, deadlineWindowDays);
    }

    private static string? Clean(string? s) => string.IsNullOrWhiteSpace(s) ? null : s.Trim();
}

/// <summary>Pure functions behind the dashboard numbers, kept separate so they are easy to unit test.</summary>
public static class StatsCalculator
{
    public static StatsResponse Compute(IReadOnlyCollection<JobApplication> apps, DateOnly today, int deadlineWindowDays)
    {
        var byStatus = Enum.GetValues<ApplicationStatus>().ToDictionary(s => s, s => apps.Count(a => a.Status == s));

        // "Sent" = everything that left the wishlist, whatever happened next.
        var sent = apps.Where(a => a.Status != ApplicationStatus.Wishlist).ToList();
        int responded = sent.Count(a => a.Status is ApplicationStatus.Interview or ApplicationStatus.Offer or ApplicationStatus.Rejected);
        int interviewed = sent.Count(a => a.Status is ApplicationStatus.Interview or ApplicationStatus.Offer
                                         || a.History.Any(h => h.To == ApplicationStatus.Interview));

        var upcoming = apps
            .Where(a => a.Status == ApplicationStatus.Wishlist && a.Deadline is not null)
            .Select(a => new UpcomingDeadline(a.Id, a.Company, a.Position, a.Deadline!.Value, a.Deadline!.Value.DayNumber - today.DayNumber))
            .Where(d => d.DaysLeft >= 0 && d.DaysLeft <= deadlineWindowDays)
            .OrderBy(d => d.DaysLeft)
            .ToList();

        return new StatsResponse(
            Total: apps.Count,
            ByStatus: byStatus,
            Sent: sent.Count,
            ResponseRate: sent.Count == 0 ? 0 : Math.Round((double)responded / sent.Count, 3),
            InterviewRate: sent.Count == 0 ? 0 : Math.Round((double)interviewed / sent.Count, 3),
            UpcomingDeadlines: upcoming);
    }
}
