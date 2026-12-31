using Npgsql;

/// <summary>Reads the teachers who have a class.</summary>
class TeacherTable(NpgsqlDataSource database)
{
    const string HasTeacherSql = "SELECT EXISTS (SELECT 1 FROM teachers WHERE google_subject = @google_id)";

    /// <summary>Says whether this Google account already belongs to a teacher.</summary>
    public async Task<bool> HasTeacher(string googleId)
    {
        await using var command = database.CreateCommand(HasTeacherSql);
        command.Parameters.AddWithValue("google_id", googleId);
        return (bool)(await command.ExecuteScalarAsync())!;
    }
}
