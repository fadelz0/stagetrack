using StageTrack.Api.Models;

namespace StageTrack.Api.Data;

/// <summary>Sample data so the board is not empty on first launch. Companies are fictional.</summary>
public static class SeedData
{
    public static void Populate(AppDbContext db, TimeProvider clock)
    {
        if (db.Applications.Any()) return;

        var now = clock.GetUtcNow().UtcDateTime;
        var today = DateOnly.FromDateTime(now);

        JobApplication Make(string company, string position, string location, WorkMode mode, ApplicationStatus status,
                            string source, int appliedDaysAgo, int? deadlineInDays = null, string? notes = null)
        {
            var app = new JobApplication
            {
                Company = company,
                Position = position,
                Location = location,
                WorkMode = mode,
                Status = status,
                Source = source,
                Notes = notes,
                AppliedOn = status == ApplicationStatus.Wishlist ? null : today.AddDays(-appliedDaysAgo),
                Deadline = deadlineInDays is int d ? today.AddDays(d) : null,
                CreatedAt = now.AddDays(-appliedDaysAgo - 2),
                UpdatedAt = now.AddDays(-appliedDaysAgo),
            };
            app.History.Add(new StatusChange { From = null, To = ApplicationStatus.Wishlist, ChangedAt = app.CreatedAt });
            if (status != ApplicationStatus.Wishlist)
                app.History.Add(new StatusChange { From = ApplicationStatus.Wishlist, To = ApplicationStatus.Applied, ChangedAt = now.AddDays(-appliedDaysAgo) });
            if (status is ApplicationStatus.Interview or ApplicationStatus.Offer or ApplicationStatus.Rejected)
                app.History.Add(new StatusChange { From = ApplicationStatus.Applied, To = status == ApplicationStatus.Offer ? ApplicationStatus.Interview : status, ChangedAt = now.AddDays(-appliedDaysAgo / 2) });
            if (status == ApplicationStatus.Offer)
                app.History.Add(new StatusChange { From = ApplicationStatus.Interview, To = ApplicationStatus.Offer, ChangedAt = now.AddDays(-1) });
            return app;
        }

        db.Applications.AddRange(
            Make("Northwind Systems", "Software Developer Intern (C#/.NET)", "Québec, QC", WorkMode.Hybrid, ApplicationStatus.Interview, "LinkedIn", 12, notes: "Technical interview: SQL + REST API design."),
            Make("Maple Cloud", "Full-Stack Intern (React/Azure)", "Montréal, QC", WorkMode.Hybrid, ApplicationStatus.Applied, "School job board", 5),
            Make("Prairie Data Co.", "Data Analytics Intern", "Calgary, AB", WorkMode.OnSite, ApplicationStatus.Applied, "Outcome Campus Connect", 3),
            Make("Harbour Robotics", "Embedded C++ Intern", "Halifax, NS", WorkMode.OnSite, ApplicationStatus.Rejected, "Company website", 20),
            Make("Aurora Fintech", "Backend Developer Intern", "Toronto, ON", WorkMode.Remote, ApplicationStatus.Offer, "Referral", 25, notes: "Offer received, answer before Friday."),
            Make("Laurentide Games", "Game Programmer Intern (Unity)", "Québec, QC", WorkMode.OnSite, ApplicationStatus.Wishlist, "Indeed", 0, deadlineInDays: 6),
            Make("Pacific Analytics", "Machine Learning Intern", "Vancouver, BC", WorkMode.Remote, ApplicationStatus.Wishlist, "LinkedIn", 0, deadlineInDays: 15)
        );
        db.SaveChanges();
    }
}
