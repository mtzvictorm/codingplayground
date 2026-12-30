using Npgsql;
using NpgsqlTypes;

/// <summary>Reads and saves the progress of one seat. The seat is found by its scrambled student code.</summary>
class ProgressTable(NpgsqlDataSource database)
{
    const string HasSeatSql = "SELECT EXISTS (SELECT 1 FROM seats WHERE code_hash = @hash)";

    const string GetProgressSql = """
        SELECT p.challenge_id, p.tries, p.solved_on
        FROM seats s JOIN progress p ON p.seat_id = s.seat_id
        WHERE s.code_hash = @hash
        ORDER BY p.challenge_id
        """;

    // The browser sends totals, not "add one". Keeping the higher total and the earlier date means
    // that a save which arrives twice, late or out of order can't change the result.
    // An unknown challenge matches no row in challenges, so nothing is saved for it.
    const string SaveProgressSql = """
        INSERT INTO progress (seat_id, challenge_id, tries, solved_on)
        SELECT s.seat_id, ch.challenge_id, @tries, @solved_on
        FROM seats s CROSS JOIN challenges ch
        WHERE s.code_hash = @hash AND ch.challenge_id = @challenge
        ON CONFLICT (seat_id, challenge_id) DO UPDATE SET
          tries = greatest(progress.tries, excluded.tries),
          solved_on = least(progress.solved_on, excluded.solved_on)
        """;

    /// <summary>Says whether a student code belongs to a seat.</summary>
    public async Task<bool> HasSeat(byte[] codeHash)
    {
        await using var command = database.CreateCommand(HasSeatSql);
        command.Parameters.AddWithValue("hash", codeHash);
        return (bool)(await command.ExecuteScalarAsync())!;
    }

    /// <summary>Returns every challenge the seat has tried.</summary>
    public async Task<List<ChallengeProgress>> GetProgress(byte[] codeHash)
    {
        await using var command = database.CreateCommand(GetProgressSql);
        command.Parameters.AddWithValue("hash", codeHash);
        await using var reader = await command.ExecuteReaderAsync();

        var progress = new List<ChallengeProgress>();
        while (await reader.ReadAsync())
        {
            DateOnly? solvedOn = reader.IsDBNull(2) ? null : reader.GetFieldValue<DateOnly>(2);
            progress.Add(new ChallengeProgress(reader.GetString(0), reader.GetInt16(1), solvedOn));
        }
        return progress;
    }

    /// <summary>
    /// Saves the totals a browser sent. Returns the ids the server doesn't know,
    /// so the browser can keep that progress and send it again later.
    /// </summary>
    public async Task<List<string>> SaveProgress(byte[] codeHash, List<ChallengeProgress> progress)
    {
        var unknownChallengeIds = new List<string>();
        foreach (var challenge in progress)
        {
            await using var command = database.CreateCommand(SaveProgressSql);
            command.Parameters.AddWithValue("hash", codeHash);
            command.Parameters.AddWithValue("challenge", challenge.ChallengeId);
            command.Parameters.AddWithValue("tries", (short)challenge.Tries);
            command.Parameters.Add(new NpgsqlParameter("solved_on", NpgsqlDbType.Date)
            {
                Value = (object?)challenge.SolvedOn ?? DBNull.Value,
            });

            var savedRows = await command.ExecuteNonQueryAsync();
            if (savedRows == 0)
            {
                unknownChallengeIds.Add(challenge.ChallengeId);
            }
        }
        return unknownChallengeIds;
    }
}
