using System.Text.RegularExpressions;

/// <summary>The two addresses a student's browser uses: one gets saved progress back, and one saves it.</summary>
static partial class ProgressEndpoints
{
    const string CodeHeader = "Student-Code";
    const int MaxTries = 9999;
    const int MaxChallengesPerSave = 500;

    public static void Map(WebApplication app, ProgressTable progressTable, StudentCodes studentCodes)
    {
        var wrongCodeLimit = new WrongCodeLimit();

        app.MapGet("/progress", (HttpRequest request) =>
            WithValidCode(request, async codeHash =>
                Results.Ok(new { progress = await progressTable.GetProgress(codeHash) })));

        app.MapPut("/progress", (HttpRequest request, SaveRequest body) =>
            WithValidCode(request, async codeHash =>
            {
                var problem = FindProblem(body.Progress);
                if (problem is not null)
                {
                    return Results.BadRequest(new { message = problem });
                }

                var unknownChallengeIds = await progressTable.SaveProgress(codeHash, body.Progress!);
                return Results.Ok(new { unknownChallengeIds });
            }));

        // Checks the student code first, and runs the action only if the code belongs to a seat.
        async Task<IResult> WithValidCode(HttpRequest request, Func<byte[], Task<IResult>> action)
        {
            var address = GetInternetAddress(request);
            if (wrongCodeLimit.MustWait(address))
            {
                return Refuse(StatusCodes.Status429TooManyRequests, "Too many wrong codes. Wait 10 minutes and try again.");
            }

            var codeHash = studentCodes.Hash(request.Headers[CodeHeader].ToString());
            if (!await progressTable.HasSeat(codeHash))
            {
                wrongCodeLimit.CountWrongCode(address);
                return Refuse(StatusCodes.Status401Unauthorized, "This code doesn't work. Check it, or ask your teacher for a new one.");
            }

            return await action(codeHash);
        }
    }

    /// <summary>Says what is wrong with the progress a browser sent, or returns null if it is fine.</summary>
    static string? FindProblem(List<ChallengeProgress>? progress)
    {
        if (progress is null || progress.Count > MaxChallengesPerSave)
        {
            return $"Send a list named progress with up to {MaxChallengesPerSave} challenges.";
        }

        // It can already be tomorrow where the student lives.
        var latestDate = DateOnly.FromDateTime(DateTime.UtcNow).AddDays(1);
        foreach (var challenge in progress)
        {
            if (challenge?.ChallengeId is null || !ChallengeIdPattern().IsMatch(challenge.ChallengeId))
            {
                return "Every challenge needs a valid challengeId.";
            }
            if (challenge.Tries is < 0 or > MaxTries)
            {
                return $"The number of tries must be between 0 and {MaxTries}.";
            }
            if (challenge.SolvedOn > latestDate)
            {
                return "A challenge can't be solved in the future.";
            }
        }
        return null;
    }

    // Cloudflare Tunnel runs on this computer, so every visitor seems to come from here.
    // It puts the visitor's real address in this header. Nobody else can reach the server to fake it.
    static string GetInternetAddress(HttpRequest request)
    {
        var cloudflareAddress = request.Headers["CF-Connecting-IP"].ToString();
        return cloudflareAddress != "" ? cloudflareAddress : $"{request.HttpContext.Connection.RemoteIpAddress}";
    }

    static IResult Refuse(int statusCode, string message) => Results.Json(new { message }, statusCode: statusCode);

    // Small letters, digits and dashes, such as "dog-years".
    [GeneratedRegex(@"^[a-z0-9-]{1,50}\z")]
    private static partial Regex ChallengeIdPattern();
}
