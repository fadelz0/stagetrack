using System.Text.Json.Serialization;
using Microsoft.EntityFrameworkCore;
using StageTrack.Api.Data;
using StageTrack.Api.Services;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers()
    .AddJsonOptions(o => o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));
builder.Services.AddProblemDetails();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(o =>
{
    var xml = Path.Combine(AppContext.BaseDirectory, "StageTrack.Api.xml");
    if (File.Exists(xml)) o.IncludeXmlComments(xml);
});
builder.Services.AddHealthChecks();

// PostgreSQL when a connection string is provided (Docker / production),
// an in-memory database otherwise so the API runs with zero setup.
// Read lazily so test hosts can override the configuration.
builder.Services.AddDbContext<AppDbContext>((sp, o) =>
{
    var cfg = sp.GetRequiredService<IConfiguration>();
    var pg = cfg.GetConnectionString("Postgres");
    if (!string.IsNullOrWhiteSpace(pg)) o.UseNpgsql(pg);
    else o.UseInMemoryDatabase(cfg["Database:InMemoryName"] ?? "stagetrack");
});

builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddScoped<IApplicationService, ApplicationService>();

const string FrontendCors = "frontend";
builder.Services.AddCors(o => o.AddPolicy(FrontendCors, p => p
    .WithOrigins(builder.Configuration.GetSection("Cors:Origins").Get<string[]>() ?? ["http://localhost:5173"])
    .AllowAnyHeader()
    .AllowAnyMethod()));

var app = builder.Build();

app.UseExceptionHandler();
app.UseStatusCodePages();

if (app.Environment.IsDevelopment() || app.Configuration.GetValue<bool>("Swagger:Enabled"))
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseCors(FrontendCors);
app.MapControllers();
app.MapHealthChecks("/health");

if (app.Configuration.GetValue("Database:Initialize", true))
{
    using var scope = app.Services.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    db.Database.EnsureCreated();
    if (app.Configuration.GetValue("Database:Seed", true))
        SeedData.Populate(db, scope.ServiceProvider.GetRequiredService<TimeProvider>());
}

app.Run();

/// <summary>Exposed for integration tests (WebApplicationFactory).</summary>
public partial class Program;
