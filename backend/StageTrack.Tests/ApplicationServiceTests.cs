using StageTrack.Api.Dtos;
using StageTrack.Api.Models;
using StageTrack.Api.Services;

namespace StageTrack.Tests;

public class ApplicationServiceTests
{
    private static (ApplicationService service, FixedTimeProvider clock) NewService()
    {
        var clock = new FixedTimeProvider(TestDb.Noon);
        return (new ApplicationService(TestDb.Create(), clock), clock);
    }

    [Fact]
    public async Task Create_trims_fields_and_records_initial_status()
    {
        var (svc, _) = NewService();

        var created = await svc.CreateAsync(new CreateApplicationRequest
        {
            Company = "  Northwind  ",
            Position = " Intern ",
            Location = "   ",
        });

        Assert.Equal("Northwind", created.Company);
        Assert.Equal("Intern", created.Position);
        Assert.Null(created.Location);
        Assert.Equal(ApplicationStatus.Wishlist, created.Status);
        Assert.Null(created.AppliedOn);
        var entry = Assert.Single(created.History);
        Assert.Null(entry.From);
        Assert.Equal(ApplicationStatus.Wishlist, entry.To);
    }

    [Fact]
    public async Task Creating_directly_as_applied_sets_applied_date_to_today()
    {
        var (svc, _) = NewService();

        var created = await svc.CreateAsync(new CreateApplicationRequest
        {
            Company = "Maple Cloud", Position = "Dev", Status = ApplicationStatus.Applied,
        });

        Assert.Equal(new DateOnly(2027, 1, 15), created.AppliedOn);
    }

    [Fact]
    public async Task Changing_status_appends_history_and_stamps_applied_date()
    {
        var (svc, clock) = NewService();
        var app = await svc.CreateAsync(new CreateApplicationRequest { Company = "A", Position = "B" });

        clock.Now = TestDb.Noon.AddDays(3);
        var moved = await svc.ChangeStatusAsync(app.Id, ApplicationStatus.Applied);

        Assert.NotNull(moved);
        Assert.Equal(ApplicationStatus.Applied, moved!.Status);
        Assert.Equal(new DateOnly(2027, 1, 18), moved.AppliedOn);
        Assert.Equal(2, moved.History.Count);
        Assert.Equal(ApplicationStatus.Wishlist, moved.History[1].From);
        Assert.Equal(ApplicationStatus.Applied, moved.History[1].To);
    }

    [Fact]
    public async Task Changing_to_the_same_status_does_not_add_history()
    {
        var (svc, _) = NewService();
        var app = await svc.CreateAsync(new CreateApplicationRequest { Company = "A", Position = "B" });

        var same = await svc.ChangeStatusAsync(app.Id, ApplicationStatus.Wishlist);

        Assert.Single(same!.History);
    }

    [Fact]
    public async Task Unknown_ids_return_null_or_false()
    {
        var (svc, _) = NewService();

        Assert.Null(await svc.GetAsync(999));
        Assert.Null(await svc.ChangeStatusAsync(999, ApplicationStatus.Offer));
        Assert.False(await svc.DeleteAsync(999));
    }

    [Fact]
    public async Task List_filters_by_status_and_search_term()
    {
        var (svc, _) = NewService();
        await svc.CreateAsync(new CreateApplicationRequest { Company = "Northwind", Position = "C# intern", Location = "Québec" });
        await svc.CreateAsync(new CreateApplicationRequest { Company = "Maple Cloud", Position = "React intern", Status = ApplicationStatus.Applied });
        await svc.CreateAsync(new CreateApplicationRequest { Company = "Prairie Data", Position = "Data intern", Location = "Calgary", Status = ApplicationStatus.Applied });

        var applied = await svc.ListAsync(ApplicationStatus.Applied, null);
        var react = await svc.ListAsync(null, "REACT");
        var calgaryApplied = await svc.ListAsync(ApplicationStatus.Applied, "calgary");

        Assert.Equal(2, applied.Count);
        Assert.Equal("Maple Cloud", Assert.Single(react).Company);
        Assert.Equal("Prairie Data", Assert.Single(calgaryApplied).Company);
    }
}

public class StatsCalculatorTests
{
    private static readonly DateOnly Today = new(2027, 1, 15);

    private static JobApplication App(ApplicationStatus status, DateOnly? deadline = null, params ApplicationStatus[] history)
    {
        var a = new JobApplication { Company = "C", Position = "P", Status = status, Deadline = deadline };
        foreach (var h in history) a.History.Add(new StatusChange { To = h });
        return a;
    }

    [Fact]
    public void Empty_board_has_zero_rates()
    {
        var stats = StatsCalculator.Compute([], Today, 14);

        Assert.Equal(0, stats.Total);
        Assert.Equal(0, stats.ResponseRate);
        Assert.Equal(0, stats.InterviewRate);
        Assert.All(stats.ByStatus.Values, v => Assert.Equal(0, v));
    }

    [Fact]
    public void Rates_are_computed_on_sent_applications_only()
    {
        var apps = new List<JobApplication>
        {
            App(ApplicationStatus.Wishlist),
            App(ApplicationStatus.Applied),
            App(ApplicationStatus.Applied),
            App(ApplicationStatus.Interview),
            App(ApplicationStatus.Rejected, null, ApplicationStatus.Applied, ApplicationStatus.Interview, ApplicationStatus.Rejected),
        };

        var stats = StatsCalculator.Compute(apps, Today, 14);

        Assert.Equal(5, stats.Total);
        Assert.Equal(4, stats.Sent);
        Assert.Equal(0.5, stats.ResponseRate);   // interview + rejected out of 4
        Assert.Equal(0.5, stats.InterviewRate);  // current interview + the one rejected after an interview
        Assert.Equal(2, stats.ByStatus[ApplicationStatus.Applied]);
    }

    [Fact]
    public void Upcoming_deadlines_only_include_wishlist_items_inside_the_window()
    {
        var apps = new List<JobApplication>
        {
            App(ApplicationStatus.Wishlist, Today.AddDays(10)),
            App(ApplicationStatus.Wishlist, Today.AddDays(2)),
            App(ApplicationStatus.Wishlist, Today.AddDays(30)),   // too far
            App(ApplicationStatus.Wishlist, Today.AddDays(-1)),   // already passed
            App(ApplicationStatus.Applied, Today.AddDays(3)),     // already sent
        };

        var stats = StatsCalculator.Compute(apps, Today, 14);

        Assert.Equal(new[] { 2, 10 }, stats.UpcomingDeadlines.Select(d => d.DaysLeft));
    }
}
