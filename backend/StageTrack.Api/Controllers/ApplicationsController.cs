using Microsoft.AspNetCore.Mvc;
using StageTrack.Api.Dtos;
using StageTrack.Api.Models;
using StageTrack.Api.Services;

namespace StageTrack.Api.Controllers;

[ApiController]
[Route("api/applications")]
[Produces("application/json")]
public class ApplicationsController(IApplicationService service) : ControllerBase
{
    /// <summary>Lists applications, optionally filtered by status and a free-text search.</summary>
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<ApplicationResponse>>> List(
        [FromQuery] ApplicationStatus? status, [FromQuery(Name = "q")] string? search, CancellationToken ct)
        => Ok(await service.ListAsync(status, search, ct));

    [HttpGet("{id:int}")]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ApplicationResponse>> Get(int id, CancellationToken ct)
        => await service.GetAsync(id, ct) is { } app ? Ok(app) : NotFound();

    [HttpPost]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<ApplicationResponse>> Create(CreateApplicationRequest request, CancellationToken ct)
    {
        var created = await service.CreateAsync(request, ct);
        return CreatedAtAction(nameof(Get), new { id = created.Id }, created);
    }

    [HttpPut("{id:int}")]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ApplicationResponse>> Update(int id, UpdateApplicationRequest request, CancellationToken ct)
        => await service.UpdateAsync(id, request, ct) is { } app ? Ok(app) : NotFound();

    /// <summary>Moves the application to another column (used by drag and drop on the board).</summary>
    [HttpPatch("{id:int}/status")]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ApplicationResponse>> ChangeStatus(int id, ChangeStatusRequest request, CancellationToken ct)
        => await service.ChangeStatusAsync(id, request.Status, ct) is { } app ? Ok(app) : NotFound();

    [HttpDelete("{id:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
        => await service.DeleteAsync(id, ct) ? NoContent() : NotFound();
}

[ApiController]
[Route("api/stats")]
[Produces("application/json")]
public class StatsController(IApplicationService service) : ControllerBase
{
    /// <summary>Dashboard numbers: counts per column, response rate, deadlines in the next N days.</summary>
    [HttpGet]
    public async Task<ActionResult<StatsResponse>> Get([FromQuery] int days = 14, CancellationToken ct = default)
        => Ok(await service.GetStatsAsync(Math.Clamp(days, 1, 90), ct));
}
