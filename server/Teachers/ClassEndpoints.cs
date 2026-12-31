using System.Security.Claims;

/// <summary>What a teacher sends to create a class.</summary>
record NewClassRequest(string? Name, int SeatCount);

/// <summary>What a teacher sends to choose when a class is deleted.</summary>
record DeleteDateRequest(DateOnly? DeleteOn);

/// <summary>The addresses a teacher's browser uses to create, list, change and delete classes.</summary>
static class ClassEndpoints
{
    const int MaxNameLength = 40;
    const int MaxSeats = 60;
    const int MaxClasses = 20;
    const int MaxMonthsKept = 12;

    public static void Map(
        WebApplication app, ClassTable classTable, ClassProgress classProgress, TeacherAccess teacherAccess, StudentCodes studentCodes)
    {
        // Every address below needs a sign-in. The SQL also checks that the class belongs to this teacher.
        var classes = app.MapGroup("/teacher/classes").AddEndpointFilter(RequireSignIn);

        classes.MapGet("", async (ClaimsPrincipal user) =>
            Results.Ok(new { classes = await classTable.GetClasses(GetGoogleId(user)) }));

        classes.MapPost("", async (ClaimsPrincipal user, NewClassRequest body) =>
        {
            if (!await teacherAccess.IsInvited(user))
            {
                return Answers.Refuse(StatusCodes.Status403Forbidden, "Enter your invite code first.");
            }

            var name = body.Name?.Trim() ?? "";
            var problem = FindProblem(name, body.SeatCount);
            if (problem is not null)
            {
                return Answers.Refuse(StatusCodes.Status400BadRequest, problem);
            }
            if ((await classTable.GetClasses(GetGoogleId(user))).Count >= MaxClasses)
            {
                return Answers.Refuse(StatusCodes.Status409Conflict, $"You can have up to {MaxClasses} classes. Delete an old one first.");
            }

            // This is the only time the codes can be shown, because the database keeps only scrambled ones.
            var codes = Enumerable.Range(1, body.SeatCount).Select(_ => StudentCodes.Create()).ToList();
            var newClass = await classTable.AddClass(
                GetGoogleId(user), name, GetToday().AddMonths(MaxMonthsKept), codes.Select(studentCodes.Hash).ToList());
            return Results.Ok(new
            {
                newClass.ClassId,
                newClass.Name,
                newClass.DeleteOn,
                seats = codes.Select((code, index) => new { seatNumber = index + 1, code }),
            });
        });

        // The class table: a row for each seat, and a number of solved challenges for each category.
        classes.MapGet("/{classId:int}", async (ClaimsPrincipal user, int classId) =>
        {
            var teacherClasses = await classTable.GetClasses(GetGoogleId(user));
            var teacherClass = teacherClasses.Find(candidate => candidate.ClassId == classId);
            if (teacherClass is null)
            {
                return NotFound();
            }

            var challengesByCategory = await classProgress.CountChallenges();
            var seats = await classProgress.GetSeatSummaries(GetGoogleId(user), classId, challengesByCategory.Keys);
            return Results.Ok(new { teacherClass.ClassId, teacherClass.Name, teacherClass.DeleteOn, challengesByCategory, seats });
        });

        classes.MapGet("/{classId:int}/seats/{seatNumber:int}", async (ClaimsPrincipal user, int classId, int seatNumber) =>
        {
            var progress = await classProgress.GetSeatProgress(GetGoogleId(user), classId, seatNumber);
            return progress is null ? NotFound() : Results.Ok(new { seatNumber, progress });
        });

        classes.MapDelete("/{classId:int}", async (ClaimsPrincipal user, int classId) =>
            DoneOrNotFound(await classTable.DeleteClass(GetGoogleId(user), classId)));

        classes.MapPut("/{classId:int}/delete-date", async (ClaimsPrincipal user, int classId, DeleteDateRequest body) =>
        {
            var latestDate = GetToday().AddMonths(MaxMonthsKept);
            if (body.DeleteOn is not DateOnly deleteOn || deleteOn <= GetToday() || deleteOn > latestDate)
            {
                return Answers.Refuse(StatusCodes.Status400BadRequest, $"Choose a date after today and no later than {latestDate:yyyy-MM-dd}.");
            }
            return DoneOrNotFound(await classTable.SetDeleteDate(GetGoogleId(user), classId, deleteOn));
        });

        // For a student who lost their code. The old code stops working, and the progress stays.
        classes.MapPost("/{classId:int}/seats/{seatNumber:int}/code", async (ClaimsPrincipal user, int classId, int seatNumber) =>
        {
            var code = StudentCodes.Create();
            var isReplaced = await classTable.ReplaceCode(GetGoogleId(user), classId, seatNumber, studentCodes.Hash(code));
            return isReplaced ? Results.Ok(new { seatNumber, code }) : NotFound();
        });

        classes.MapDelete("/{classId:int}/seats/{seatNumber:int}", async (ClaimsPrincipal user, int classId, int seatNumber) =>
            DoneOrNotFound(await classTable.DeleteSeat(GetGoogleId(user), classId, seatNumber)));
    }

    static async ValueTask<object?> RequireSignIn(EndpointFilterInvocationContext context, EndpointFilterDelegate next)
    {
        if (TeacherAccess.GetGoogleId(context.HttpContext.User) is null)
        {
            return Answers.Refuse(StatusCodes.Status401Unauthorized, "Sign in first.");
        }
        return await next(context);
    }

    // RequireSignIn has already checked that there is one.
    static string GetGoogleId(ClaimsPrincipal user) => TeacherAccess.GetGoogleId(user)!;

    /// <summary>Says what is wrong with a new class, or returns null if it is fine.</summary>
    static string? FindProblem(string name, int seatCount)
    {
        if (name.Length is < 1 or > MaxNameLength || name.Any(char.IsControl))
        {
            return $"The class name must have between 1 and {MaxNameLength} characters.";
        }
        if (seatCount is < 1 or > MaxSeats)
        {
            return $"A class can have between 1 and {MaxSeats} seats.";
        }
        return null;
    }

    static DateOnly GetToday() => DateOnly.FromDateTime(DateTime.UtcNow);

    static IResult DoneOrNotFound(bool isFound) => isFound ? Results.NoContent() : NotFound();

    // Another teacher's class gets the same answer as a missing one, so nobody can find out which classes exist.
    static IResult NotFound() => Answers.Refuse(StatusCodes.Status404NotFound, "This class or seat doesn't exist.");
}
