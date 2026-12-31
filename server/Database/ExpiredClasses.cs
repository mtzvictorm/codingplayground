using Npgsql;

/// <summary>Deletes classes after the date their teacher sees on the class page.</summary>
class ExpiredClasses(NpgsqlDataSource database, ILogger logger)
{
    // Dates here follow UTC, which is a few hours ahead of the United States.
    // Waiting until the date is over in UTC means a class is never deleted a day early there.
    const string IsExpired = "delete_on < @today";

    // Locking these teachers makes a new class wait until the deletion is done.
    // Otherwise a teacher could be deleted at the moment they create a class.
    const string LockTeachersSql = $"""
        SELECT teacher_id FROM teachers
        WHERE teacher_id IN (SELECT teacher_id FROM classes WHERE {IsExpired})
        ORDER BY teacher_id
        FOR UPDATE
        """;

    // The seats and progress go too, because of ON DELETE CASCADE in the tables.
    const string DeleteClassesSql = $"DELETE FROM classes WHERE {IsExpired}";

    // Without classes, there is no reason to keep a teacher's Google ID.
    const string DeleteTeachersSql = """
        DELETE FROM teachers t
        WHERE t.teacher_id = ANY(@teachers)
          AND NOT EXISTS (SELECT 1 FROM classes c WHERE c.teacher_id = t.teacher_id)
        """;

    /// <summary>Deletes the classes whose date has passed, and teachers who then have no classes left.</summary>
    public async Task Delete()
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        await using var connection = await database.OpenConnectionAsync();
        await using var transaction = await connection.BeginTransactionAsync();

        var teacherIds = await LockTeachers(connection, today);

        await using var deleteClasses = new NpgsqlCommand(DeleteClassesSql, connection);
        deleteClasses.Parameters.AddWithValue("today", today);
        var deletedClasses = await deleteClasses.ExecuteNonQueryAsync();

        await using var deleteTeachers = new NpgsqlCommand(DeleteTeachersSql, connection);
        deleteTeachers.Parameters.AddWithValue("teachers", teacherIds);
        await deleteTeachers.ExecuteNonQueryAsync();

        await transaction.CommitAsync();
        if (deletedClasses > 0)
        {
            logger.LogInformation("Classes deleted because their date passed: {Count}", deletedClasses);
        }
    }

    /// <summary>Deletes expired classes again and again, until the server stops.</summary>
    public async Task DeleteRegularly(TimeSpan timeBetween, CancellationToken serverStopping)
    {
        using var timer = new PeriodicTimer(timeBetween);
        try
        {
            while (await timer.WaitForNextTickAsync(serverStopping))
            {
                await TryDelete();
            }
        }
        catch (OperationCanceledException)
        {
            logger.LogDebug("The server is stopping, so the regular deletion stops too.");
        }
    }

    // The database can be away for a moment, for example during an update. The next try will catch up.
    async Task TryDelete()
    {
        try
        {
            await Delete();
        }
        catch (NpgsqlException error)
        {
            logger.LogError(error, "Expired classes couldn't be deleted. The server will try again.");
        }
    }

    static async Task<List<int>> LockTeachers(NpgsqlConnection connection, DateOnly today)
    {
        await using var command = new NpgsqlCommand(LockTeachersSql, connection);
        command.Parameters.AddWithValue("today", today);
        await using var reader = await command.ExecuteReaderAsync();

        var teacherIds = new List<int>();
        while (await reader.ReadAsync())
        {
            teacherIds.Add(reader.GetInt32(0));
        }
        return teacherIds;
    }
}
