using Npgsql;

/// <summary>One row of the class table: how many challenges a seat has solved in each category.</summary>
record SeatSummary(int SeatNumber, Dictionary<string, int> SolvedByCategory);

/// <summary>
/// Reads the progress of a teacher's students. Like in ClassTable, every SQL statement about a class
/// includes the teacher's Google ID.
/// </summary>
class ClassProgress(NpgsqlDataSource database)
{
    const string CountChallengesSql = """
        SELECT category, count(*) FROM challenges WHERE is_active GROUP BY category ORDER BY category
        """;

    // LEFT JOIN keeps every seat, even one that hasn't tried anything.
    // It starts from the seats of one class, so it never reads the progress of other classes.
    const string GetSolvedCountsSql = """
        SELECT s.seat_number, ch.category, count(p.solved_on)
        FROM teachers t
        JOIN classes c ON c.teacher_id = t.teacher_id
        JOIN seats s ON s.class_id = c.class_id
        LEFT JOIN progress p ON p.seat_id = s.seat_id
        LEFT JOIN challenges ch ON ch.challenge_id = p.challenge_id AND ch.is_active
        WHERE c.class_id = @class AND t.google_subject = @google_id
        GROUP BY s.seat_number, ch.category
        ORDER BY s.seat_number, ch.category
        """;

    // A seat without progress gives one row with an empty challenge. No row at all means there is no such seat.
    const string GetSeatProgressSql = """
        SELECT ch.challenge_id, p.tries, p.solved_on
        FROM teachers t
        JOIN classes c ON c.teacher_id = t.teacher_id
        JOIN seats s ON s.class_id = c.class_id
        LEFT JOIN progress p ON p.seat_id = s.seat_id
        LEFT JOIN challenges ch ON ch.challenge_id = p.challenge_id AND ch.is_active
        WHERE c.class_id = @class AND t.google_subject = @google_id AND s.seat_number = @seat
        ORDER BY ch.challenge_id
        """;

    /// <summary>Returns how many challenges the site has in each category.</summary>
    public async Task<Dictionary<string, int>> CountChallenges()
    {
        await using var command = database.CreateCommand(CountChallengesSql);
        await using var reader = await command.ExecuteReaderAsync();

        var countByCategory = new Dictionary<string, int>();
        while (await reader.ReadAsync())
        {
            countByCategory[reader.GetString(0)] = (int)reader.GetInt64(1);
        }
        return countByCategory;
    }

    /// <summary>Returns a row for every seat in the class, with 0 for a category where nothing is solved.</summary>
    public async Task<List<SeatSummary>> GetSeatSummaries(string googleId, int classId, IEnumerable<string> categories)
    {
        await using var command = database.CreateCommand(GetSolvedCountsSql);
        command.Parameters.AddWithValue("google_id", googleId);
        command.Parameters.AddWithValue("class", classId);
        await using var reader = await command.ExecuteReaderAsync();

        var seats = new List<SeatSummary>();
        while (await reader.ReadAsync())
        {
            var seatNumber = reader.GetInt16(0);
            if (seats.LastOrDefault()?.SeatNumber != seatNumber)
            {
                seats.Add(new SeatSummary(seatNumber, categories.ToDictionary(category => category, _ => 0)));
            }

            // The category is empty for a seat without progress, and for challenges that left the site.
            if (!reader.IsDBNull(1))
            {
                seats[^1].SolvedByCategory[reader.GetString(1)] = (int)reader.GetInt64(2);
            }
        }
        return seats;
    }

    /// <summary>Returns every challenge a seat has tried, or null if the teacher has no such seat.</summary>
    public async Task<List<ChallengeProgress>?> GetSeatProgress(string googleId, int classId, int seatNumber)
    {
        await using var command = database.CreateCommand(GetSeatProgressSql);
        command.Parameters.AddWithValue("google_id", googleId);
        command.Parameters.AddWithValue("class", classId);
        command.Parameters.AddWithValue("seat", seatNumber);
        await using var reader = await command.ExecuteReaderAsync();
        if (!reader.HasRows)
        {
            return null;
        }

        var progress = new List<ChallengeProgress>();
        while (await reader.ReadAsync())
        {
            if (!reader.IsDBNull(0))
            {
                DateOnly? solvedOn = reader.IsDBNull(2) ? null : reader.GetFieldValue<DateOnly>(2);
                progress.Add(new ChallengeProgress(reader.GetString(0), reader.GetInt16(1), solvedOn));
            }
        }
        return progress;
    }
}
