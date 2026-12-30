# syntax=docker/dockerfile:1

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY ProjectNtfy.Api.csproj ./
RUN dotnet restore ProjectNtfy.Api.csproj

COPY . ./
RUN dotnet publish ProjectNtfy.Api.csproj -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app

# Persistent directory for SQLite database
RUN mkdir -p /app/data

COPY --from=build /app/publish ./

ENV ASPNETCORE_URLS=http://+:8080
ENV DATABASE_CONNECTION_STRING="Data Source=/app/data/ntfy_leads.db"

EXPOSE 8080

ENTRYPOINT ["dotnet", "ProjectNtfy.Api.dll"]
