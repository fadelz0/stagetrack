using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Mvc.Testing;
using StageTrack.Api.Dtos;
using StageTrack.Api.Models;

namespace StageTrack.Tests;

public class ApiTests : IClassFixture<ApiTests.Factory>
{
    public class Factory : WebApplicationFactory<Program>
    {
        protected override void ConfigureWebHost(Microsoft.AspNetCore.Hosting.IWebHostBuilder builder)
        {
            builder.UseSetting("ConnectionStrings:Postgres", "");
            builder.UseSetting("Database:InMemoryName", $"api-tests-{Guid.NewGuid()}");
            builder.UseSetting("Database:Seed", "false");
        }
    }

    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() },
    };

    private readonly HttpClient _client;

    public ApiTests(Factory factory) => _client = factory.CreateClient();

    [Fact]
    public async Task Health_endpoint_is_up()
    {
        var res = await _client.GetAsync("/health");
        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
    }

    [Fact]
    public async Task Full_lifecycle_create_move_update_delete()
    {
        var create = await _client.PostAsJsonAsync("/api/applications",
            new { company = "Aurora Fintech", position = "Backend intern", workMode = "Remote" }, Json);
        Assert.Equal(HttpStatusCode.Created, create.StatusCode);
        var created = (await create.Content.ReadFromJsonAsync<ApplicationResponse>(Json))!;
        Assert.Equal(WorkMode.Remote, created.WorkMode);
        Assert.NotNull(create.Headers.Location);

        var move = await _client.PatchAsJsonAsync($"/api/applications/{created.Id}/status", new { status = "Interview" }, Json);
        move.EnsureSuccessStatusCode();
        var moved = (await move.Content.ReadFromJsonAsync<ApplicationResponse>(Json))!;
        Assert.Equal(ApplicationStatus.Interview, moved.Status);
        Assert.NotNull(moved.AppliedOn);

        var update = await _client.PutAsJsonAsync($"/api/applications/{created.Id}",
            new { company = "Aurora Fintech", position = "Backend intern", notes = "Bring portfolio" }, Json);
        update.EnsureSuccessStatusCode();
        Assert.Equal("Bring portfolio", (await update.Content.ReadFromJsonAsync<ApplicationResponse>(Json))!.Notes);

        var stats = await _client.GetFromJsonAsync<StatsResponse>("/api/stats", Json);
        Assert.True(stats!.ByStatus[ApplicationStatus.Interview] >= 1);

        Assert.Equal(HttpStatusCode.NoContent, (await _client.DeleteAsync($"/api/applications/{created.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await _client.GetAsync($"/api/applications/{created.Id}")).StatusCode);
    }

    [Fact]
    public async Task Invalid_payload_returns_400_problem_details()
    {
        var res = await _client.PostAsJsonAsync("/api/applications", new { company = "", position = "x", postingUrl = "not a url" }, Json);

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
        var body = await res.Content.ReadAsStringAsync();
        Assert.Contains("Company", body);
        Assert.Contains("PostingUrl", body);
    }

    [Fact]
    public async Task Unknown_application_returns_404()
    {
        var res = await _client.PatchAsJsonAsync("/api/applications/424242/status", new { status = "Offer" }, Json);
        Assert.Equal(HttpStatusCode.NotFound, res.StatusCode);
    }
}
