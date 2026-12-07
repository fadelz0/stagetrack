using System.ComponentModel.DataAnnotations;
using StageTrack.Api.Models;

namespace StageTrack.Api.Dtos;

public record CreateApplicationRequest
{
    [Required, StringLength(120, MinimumLength = 1)]
    public string Company { get; init; } = "";

    [Required, StringLength(160, MinimumLength = 1)]
    public string Position { get; init; } = "";

    [StringLength(120)]
    public string? Location { get; init; }

    public WorkMode WorkMode { get; init; } = WorkMode.OnSite;

    public ApplicationStatus Status { get; init; } = ApplicationStatus.Wishlist;

    [StringLength(80)]
    public string? Source { get; init; }

    [Url, StringLength(500)]
    public string? PostingUrl { get; init; }

    [StringLength(4000)]
    public string? Notes { get; init; }

    public DateOnly? AppliedOn { get; init; }
    public DateOnly? Deadline { get; init; }
}

/// <summary>Full replacement of the editable fields. Status changes go through the dedicated endpoint.</summary>
public record UpdateApplicationRequest
{
    [Required, StringLength(120, MinimumLength = 1)]
    public string Company { get; init; } = "";

    [Required, StringLength(160, MinimumLength = 1)]
    public string Position { get; init; } = "";

    [StringLength(120)]
    public string? Location { get; init; }

    public WorkMode WorkMode { get; init; } = WorkMode.OnSite;

    [StringLength(80)]
    public string? Source { get; init; }

    [Url, StringLength(500)]
    public string? PostingUrl { get; init; }

    [StringLength(4000)]
    public string? Notes { get; init; }

    public DateOnly? AppliedOn { get; init; }
    public DateOnly? Deadline { get; init; }
}

public record ChangeStatusRequest
{
    [Required]
    public ApplicationStatus Status { get; init; }
}

public record StatusChangeResponse(ApplicationStatus? From, ApplicationStatus To, DateTime ChangedAt);

public record ApplicationResponse(
    int Id,
    string Company,
    string Position,
    string? Location,
    WorkMode WorkMode,
    ApplicationStatus Status,
    string? Source,
    string? PostingUrl,
    string? Notes,
    DateOnly? AppliedOn,
    DateOnly? Deadline,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    IReadOnlyList<StatusChangeResponse> History)
{
    public static ApplicationResponse From(JobApplication a) => new(
        a.Id, a.Company, a.Position, a.Location, a.WorkMode, a.Status, a.Source, a.PostingUrl, a.Notes,
        a.AppliedOn, a.Deadline, a.CreatedAt, a.UpdatedAt,
        a.History.OrderBy(h => h.ChangedAt).Select(h => new StatusChangeResponse(h.From, h.To, h.ChangedAt)).ToList());
}

public record UpcomingDeadline(int Id, string Company, string Position, DateOnly Deadline, int DaysLeft);

public record StatsResponse(
    int Total,
    IReadOnlyDictionary<ApplicationStatus, int> ByStatus,
    int Sent,
    double ResponseRate,
    double InterviewRate,
    IReadOnlyList<UpcomingDeadline> UpcomingDeadlines);
