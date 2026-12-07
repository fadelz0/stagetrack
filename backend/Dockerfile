# ---- build
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY StageTrack.Api/StageTrack.Api.csproj StageTrack.Api/
RUN dotnet restore StageTrack.Api/StageTrack.Api.csproj
COPY StageTrack.Api/ StageTrack.Api/
RUN dotnet publish StageTrack.Api/StageTrack.Api.csproj -c Release -o /app --no-restore

# ---- runtime
FROM mcr.microsoft.com/dotnet/aspnet:8.0
WORKDIR /app
COPY --from=build /app .
ENV ASPNETCORE_URLS=http://+:8080
EXPOSE 8080
USER app
ENTRYPOINT ["dotnet", "StageTrack.Api.dll"]
