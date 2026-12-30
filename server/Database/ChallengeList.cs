using System.Text.Json;
using Npgsql;

/// <summary>Copies the list of challenges from the website's files into the database.</summary>
static class ChallengeList
{
    // The project file copies public/challenges here when the server is built.
    static readonly string ChallengesFolder = Path.Combine(AppContext.BaseDirectory, "Challenges");

    // "excluded" means the values that were about to be added.
    const string SaveChallengeSql = """
        INSERT INTO challenges (challenge_id, category) VALUES (@id, @category)
        ON CONFLICT (challenge_id) DO UPDATE SET category = excluded.category, is_active = true
        """;

    // A removed challenge is only marked, never deleted, so students keep the progress they made on it.
    const string MarkRemovedSql = "UPDATE challenges SET is_active = false WHERE challenge_id <> ALL (@ids)";

    /// <summary>Adds new challenges and marks the ones that are no longer on the site.</summary>
    public static async Task Update(NpgsqlDataSource database)
    {
        var challenges = ReadChallengeFiles();

        await using var connection = await database.OpenConnectionAsync();
        await using var transaction = await connection.BeginTransactionAsync();

        foreach (var challenge in challenges)
        {
            await using var saveChallenge = new NpgsqlCommand(SaveChallengeSql, connection, transaction);
            saveChallenge.Parameters.AddWithValue("id", challenge.Id);
            saveChallenge.Parameters.AddWithValue("category", challenge.Category);
            await saveChallenge.ExecuteNonQueryAsync();
        }

        await using var markRemoved = new NpgsqlCommand(MarkRemovedSql, connection, transaction);
        markRemoved.Parameters.AddWithValue("ids", challenges.Select(challenge => challenge.Id).ToArray());
        await markRemoved.ExecuteNonQueryAsync();

        await transaction.CommitAsync();
    }

    static List<Challenge> ReadChallengeFiles()
    {
        var challenges = new List<Challenge>();
        foreach (var file in Directory.GetFiles(ChallengesFolder, "*.json"))
        {
            challenges.AddRange(JsonSerializer.Deserialize<List<Challenge>>(File.ReadAllText(file), JsonSerializerOptions.Web)!);
        }

        // Without this check, a missing file would mark every challenge as removed.
        if (challenges.Count == 0)
        {
            throw new InvalidOperationException($"No challenges were found in {ChallengesFolder}.");
        }
        return challenges;
    }

    // The files hold more, such as the description, but the database only needs these two.
    record Challenge(string Id, string Category);
}
