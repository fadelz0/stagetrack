namespace StageTrack.Api.Models;

/// <summary>Where an application currently stands in the hiring pipeline.</summary>
public enum ApplicationStatus
{
    Wishlist = 0,
    Applied = 1,
    Interview = 2,
    Offer = 3,
    Rejected = 4,
}

public enum WorkMode
{
    OnSite = 0,
    Hybrid = 1,
    Remote = 2,
}

/// <summary>An internship or job application tracked by the user.</summary>
public class JobApplication
{
    public int Id { get; set; }

    public required string Company { get; set; }
    public required string Position { get; set; }
    public string? Location { get; set; }
    public WorkMode WorkMode { get; set; } = WorkMode.OnSite;

    public ApplicationStatus Status { get; set; } = ApplicationStatus.Wishlist;

    /// <summary>Where the posting was found (LinkedIn, school job board, referral…).</summary>
    public string? Source { get; set; }
    public string? PostingUrl { get; set; }
    public string? Notes { get; set; }

    public DateOnly? AppliedOn { get; set; }
    public DateOnly? Deadline { get; set; }

    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    public List<StatusChange> History { get; set; } = new();
}

/// <summary>Audit trail entry written every time an application moves to another column.</summary>
public class StatusChange
{
    public int Id { get; set; }
    public int JobApplicationId { get; set; }
    public ApplicationStatus? From { get; set; }
    public ApplicationStatus To { get; set; }
    public DateTime ChangedAt { get; set; }
}
