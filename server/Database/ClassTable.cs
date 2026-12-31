using Npgsql;

/// <summary>A class as its teacher sees it in the list.</summary>
record TeacherClass(int ClassId, string Name, int SeatCount, DateOnly DeleteOn);

/// <summary>
/// Reads and changes a teacher's classes. Every SQL statement includes the teacher's Google ID,
/// so a teacher can never reach another teacher's class.
/// </summary>
class ClassTable(NpgsqlDataSource database)
{
    const string GetClassesSql = """
        SELECT c.class_id, c.name, count(s.seat_id), c.delete_on
        FROM teachers t
        JOIN classes c ON c.teacher_id = t.teacher_id
        LEFT JOIN seats s ON s.class_id = c.class_id
        WHERE t.google_subject = @google_id
        GROUP BY c.class_id
        ORDER BY c.class_id
        """;

    // For a teacher who is already here, the update changes nothing, but it locks the row until the class is saved.
    // Without it, deleting the teacher's last class at the same moment could remove the teacher too early.
    const string AddTeacherSql = """
        INSERT INTO teachers (google_subject) VALUES (@google_id)
        ON CONFLICT (google_subject) DO UPDATE SET google_subject = excluded.google_subject
        RETURNING teacher_id
        """;

    const string AddClassSql = """
        INSERT INTO classes (teacher_id, name, delete_on) VALUES (@teacher, @name, @delete_on)
        RETURNING class_id
        """;

    const string AddSeatSql = "INSERT INTO seats (class_id, seat_number, code_hash) VALUES (@class, @seat, @hash)";

    const string LockTeacherSql = "SELECT teacher_id FROM teachers WHERE google_subject = @google_id FOR UPDATE";

    const string DeleteClassSql = $"DELETE FROM classes WHERE {IsTeachersClass}";

    const string DeleteTeacherWithoutClassesSql = """
        DELETE FROM teachers t
        WHERE t.google_subject = @google_id
          AND NOT EXISTS (SELECT 1 FROM classes c WHERE c.teacher_id = t.teacher_id)
        """;

    const string SetDeleteDateSql = $"UPDATE classes SET delete_on = @delete_on WHERE {IsTeachersClass}";

    const string ReplaceCodeSql = $"UPDATE seats SET code_hash = @hash WHERE {IsTeachersSeat}";

    const string DeleteSeatSql = $"DELETE FROM seats WHERE {IsTeachersSeat}";

    const string IsTeachersClass =
        "class_id = @class AND teacher_id = (SELECT teacher_id FROM teachers WHERE google_subject = @google_id)";

    const string IsTeachersSeat =
        $"seat_number = @seat AND class_id = (SELECT class_id FROM classes WHERE {IsTeachersClass})";

    /// <summary>Returns the teacher's classes, oldest first.</summary>
    public async Task<List<TeacherClass>> GetClasses(string googleId)
    {
        await using var command = database.CreateCommand(GetClassesSql);
        command.Parameters.AddWithValue("google_id", googleId);
        await using var reader = await command.ExecuteReaderAsync();

        var classes = new List<TeacherClass>();
        while (await reader.ReadAsync())
        {
            classes.Add(new TeacherClass(
                reader.GetInt32(0), reader.GetString(1), (int)reader.GetInt64(2), reader.GetFieldValue<DateOnly>(3)));
        }
        return classes;
    }

    /// <summary>Adds a class with one seat for each scrambled code. A new teacher is added too.</summary>
    public async Task<TeacherClass> AddClass(string googleId, string name, DateOnly deleteOn, List<byte[]> codeHashes)
    {
        // A transaction means everything is saved or nothing is, so there is never a class with half its seats.
        await using var connection = await database.OpenConnectionAsync();
        await using var transaction = await connection.BeginTransactionAsync();

        await using var addTeacher = new NpgsqlCommand(AddTeacherSql, connection);
        addTeacher.Parameters.AddWithValue("google_id", googleId);
        var teacherId = (int)(await addTeacher.ExecuteScalarAsync())!;

        await using var addClass = new NpgsqlCommand(AddClassSql, connection);
        addClass.Parameters.AddWithValue("teacher", teacherId);
        addClass.Parameters.AddWithValue("name", name);
        addClass.Parameters.AddWithValue("delete_on", deleteOn);
        var classId = (int)(await addClass.ExecuteScalarAsync())!;

        for (var index = 0; index < codeHashes.Count; index += 1)
        {
            await using var addSeat = new NpgsqlCommand(AddSeatSql, connection);
            addSeat.Parameters.AddWithValue("class", classId);
            addSeat.Parameters.AddWithValue("seat", index + 1);
            addSeat.Parameters.AddWithValue("hash", codeHashes[index]);
            await addSeat.ExecuteNonQueryAsync();
        }

        await transaction.CommitAsync();
        return new TeacherClass(classId, name, codeHashes.Count, deleteOn);
    }

    /// <summary>
    /// Deletes a class with its seats and progress. If it was the teacher's last class, the teacher is deleted too,
    /// because then there is no reason to keep their ID number. Returns false if the teacher has no such class.
    /// </summary>
    public async Task<bool> DeleteClass(string googleId, int classId)
    {
        await using var connection = await database.OpenConnectionAsync();
        await using var transaction = await connection.BeginTransactionAsync();

        await using var lockTeacher = new NpgsqlCommand(LockTeacherSql, connection);
        lockTeacher.Parameters.AddWithValue("google_id", googleId);
        await lockTeacher.ExecuteNonQueryAsync();

        await using var deleteClass = new NpgsqlCommand(DeleteClassSql, connection);
        deleteClass.Parameters.AddWithValue("google_id", googleId);
        deleteClass.Parameters.AddWithValue("class", classId);
        var deletedClasses = await deleteClass.ExecuteNonQueryAsync();

        await using var deleteTeacher = new NpgsqlCommand(DeleteTeacherWithoutClassesSql, connection);
        deleteTeacher.Parameters.AddWithValue("google_id", googleId);
        await deleteTeacher.ExecuteNonQueryAsync();

        await transaction.CommitAsync();
        return deletedClasses > 0;
    }

    /// <summary>Chooses the day the class is deleted. Returns false if the teacher has no such class.</summary>
    public async Task<bool> SetDeleteDate(string googleId, int classId, DateOnly deleteOn)
    {
        await using var command = CreateClassCommand(SetDeleteDateSql, googleId, classId);
        command.Parameters.AddWithValue("delete_on", deleteOn);
        return await command.ExecuteNonQueryAsync() > 0;
    }

    /// <summary>Gives a seat a new code and keeps its progress. Returns false if the teacher has no such seat.</summary>
    public async Task<bool> ReplaceCode(string googleId, int classId, int seatNumber, byte[] codeHash)
    {
        await using var command = CreateClassCommand(ReplaceCodeSql, googleId, classId);
        command.Parameters.AddWithValue("seat", seatNumber);
        command.Parameters.AddWithValue("hash", codeHash);
        return await command.ExecuteNonQueryAsync() > 0;
    }

    /// <summary>Deletes a seat and its progress. Returns false if the teacher has no such seat.</summary>
    public async Task<bool> DeleteSeat(string googleId, int classId, int seatNumber)
    {
        await using var command = CreateClassCommand(DeleteSeatSql, googleId, classId);
        command.Parameters.AddWithValue("seat", seatNumber);
        return await command.ExecuteNonQueryAsync() > 0;
    }

    NpgsqlCommand CreateClassCommand(string sql, string googleId, int classId)
    {
        var command = database.CreateCommand(sql);
        command.Parameters.AddWithValue("google_id", googleId);
        command.Parameters.AddWithValue("class", classId);
        return command;
    }
}
