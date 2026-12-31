using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Google;

/// <summary>What a browser sends when a new teacher types the invite code.</summary>
record InviteRequest(string? InviteCode);

/// <summary>The addresses a teacher's browser uses to sign in, enter the invite code and sign out.</summary>
static class TeacherEndpoints
{
    const string InvitedClaim = "invited";

    public static void Map(WebApplication app, TeacherTable teacherTable, InviteCode inviteCode)
    {
        var wrongCodeLimit = new WrongCodeLimit();

        app.MapGet("/teacher/sign-in", () => Results.Challenge(
            new AuthenticationProperties { RedirectUri = TeacherSignIn.AfterSignInPath },
            [GoogleDefaults.AuthenticationScheme]));

        app.MapGet("/teacher", async (ClaimsPrincipal user) => Results.Ok(new
        {
            isSignedIn = GetGoogleId(user) is not null,
            isInvited = await IsInvited(user),
        }));

        // The invitation is kept in the sign-in cookie. Nothing is saved in the database until the teacher creates a class.
        app.MapPost("/teacher/invite", async (HttpContext context, InviteRequest body) =>
        {
            var googleId = GetGoogleId(context.User);
            if (googleId is null)
            {
                return Refuse(StatusCodes.Status401Unauthorized, "Sign in first.");
            }
            if (wrongCodeLimit.MustWait(context.Request))
            {
                return Refuse(StatusCodes.Status429TooManyRequests, "Too many wrong codes. Wait 10 minutes and try again.");
            }
            if (!inviteCode.Matches(body.InviteCode))
            {
                wrongCodeLimit.CountWrongCode(context.Request);
                return Refuse(StatusCodes.Status403Forbidden, "This invite code doesn't work. Check it and try again.");
            }

            await context.SignInAsync(CreateInvitedTeacher(googleId));
            return Results.NoContent();
        });

        app.MapPost("/teacher/sign-out", async (HttpContext context) =>
        {
            await context.SignOutAsync();
            return Results.NoContent();
        });

        // A teacher who already has a class doesn't need the invite code again.
        async Task<bool> IsInvited(ClaimsPrincipal user)
        {
            var googleId = GetGoogleId(user);
            if (googleId is null)
            {
                return false;
            }
            return user.HasClaim(claim => claim.Type == InvitedClaim) || await teacherTable.HasTeacher(googleId);
        }
    }

    /// <summary>Returns the ID number Google gave the teacher, or null if nobody is signed in.</summary>
    static string? GetGoogleId(ClaimsPrincipal user) => user.FindFirstValue(ClaimTypes.NameIdentifier);

    static ClaimsPrincipal CreateInvitedTeacher(string googleId)
    {
        Claim[] claims = [new(ClaimTypes.NameIdentifier, googleId), new(InvitedClaim, "yes")];
        return new ClaimsPrincipal(new ClaimsIdentity(claims, "Google"));
    }

    static IResult Refuse(int statusCode, string message) => Results.Json(new { message }, statusCode: statusCode);
}
