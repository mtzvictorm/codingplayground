using Npgsql;

/// <summary>Prepares the database when the server starts.</summary>
static class DatabaseSetup
{
    static readonly string SqlFolder = Path.Combine(AppContext.BaseDirectory, "Database");

    /// <summary>
    /// Runs the migrations that haven't run yet, in order. A migration is a numbered SQL file that changes the tables.
    /// </summary>
    public static async Task RunNewMigrations(NpgsqlDataSource database)
    {
        await RunSql(database, "CREATE TABLE IF NOT EXISTS schema_migrations (version integer PRIMARY KEY)");
        var finishedVersions = await GetFinishedVersions(database);

        var migrationFiles = Directory.GetFiles(Path.Combine(SqlFolder, "migrations"), "*.sql");
        foreach (var file in migrationFiles.OrderBy(GetVersion))
        {
            if (!finishedVersions.Contains(GetVersion(file)))
            {
                await RunMigration(database, file);
                Console.WriteLine($"Database updated: {Path.GetFileName(file)}");
            }
        }
    }

    /// <summary>Adds two made-up classes, replacing the ones from last time.</summary>
    public static async Task AddMadeUpClasses(NpgsqlDataSource database)
    {
        var sql = await File.ReadAllTextAsync(Path.Combine(SqlFolder, "made-up-classes.sql"));
        await RunSql(database, sql);
    }

    // A transaction means everything works or nothing changes, so a failed migration can't leave half a table behind.
    static async Task RunMigration(NpgsqlDataSource database, string file)
    {
        await using var connection = await database.OpenConnectionAsync();
        await using var transaction = await connection.BeginTransactionAsync();

        await using var migration = new NpgsqlCommand(await File.ReadAllTextAsync(file), connection, transaction);
        await migration.ExecuteNonQueryAsync();

        await using var saveVersion = new NpgsqlCommand(
            "INSERT INTO schema_migrations (version) VALUES (@version)", connection, transaction);
        saveVersion.Parameters.AddWithValue("version", GetVersion(file));
        await saveVersion.ExecuteNonQueryAsync();

        await transaction.CommitAsync();
    }

    static async Task<HashSet<int>> GetFinishedVersions(NpgsqlDataSource database)
    {
        await using var command = database.CreateCommand("SELECT version FROM schema_migrations");
        await using var reader = await command.ExecuteReaderAsync();

        var versions = new HashSet<int>();
        while (await reader.ReadAsync())
        {
            versions.Add(reader.GetInt32(0));
        }
        return versions;
    }

    static async Task RunSql(NpgsqlDataSource database, string sql)
    {
        await using var command = database.CreateCommand(sql);
        await command.ExecuteNonQueryAsync();
    }

    // "001-create-tables.sql" is version 1.
    static int GetVersion(string file) => int.Parse(Path.GetFileName(file).Split('-')[0]);
}
