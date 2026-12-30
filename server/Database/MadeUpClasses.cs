using Npgsql;

/// <summary>Adds made-up classes for practice and testing. Never use this with a real database.</summary>
static class MadeUpClasses
{
    // Seat 1 starts with no progress, and seat 2 has solved every challenge.
    static readonly (int SeatNumber, string Code)[] PracticeCodes = [(1, "PRACTICE-1"), (2, "PRACTICE-2")];

    const string SetCodeSql = """
        UPDATE seats SET code_hash = @hash
        WHERE seat_number = @seat AND class_id = (
          SELECT class_id FROM classes JOIN teachers USING (teacher_id)
          WHERE google_subject = 'made-up-teacher' AND name = 'Period 3')
        """;

    /// <summary>Adds two classes, replacing the ones from last time, and gives two seats in Period 3 an easy code.</summary>
    public static async Task Add(NpgsqlDataSource database, StudentCodes studentCodes)
    {
        var sqlFile = Path.Combine(AppContext.BaseDirectory, "Database", "made-up-classes.sql");
        await using var addClasses = database.CreateCommand(await File.ReadAllTextAsync(sqlFile));
        await addClasses.ExecuteNonQueryAsync();

        Console.WriteLine("Added 2 made-up classes with 30 seats each.");
        foreach (var (seatNumber, code) in PracticeCodes)
        {
            await using var setCode = database.CreateCommand(SetCodeSql);
            setCode.Parameters.AddWithValue("hash", studentCodes.Hash(code));
            setCode.Parameters.AddWithValue("seat", seatNumber);
            await setCode.ExecuteNonQueryAsync();
            Console.WriteLine($"Student code for Period 3, seat {seatNumber}: {code}");
        }
    }
}
