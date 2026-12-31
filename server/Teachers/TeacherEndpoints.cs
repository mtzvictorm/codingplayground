using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Google;

/// <summary>What a browser sends when a new teacher types the invite code.</summary>
record InviteRequest(string? InviteCode);

/// <summary>The addresses a teacher's browser uses to sign in, enter the invite code and sign out.</summary>
static class TeacherEndpoints
{
    public static void Map(WebApplication app, TeacherAccess teacherAccess, InviteCode inviteCode)
    {
        var wrongCodeLimit = new WrongCodeLimit();

        app.MapGet("/teacher/sign-in", () => Results.Challenge(
            new AuthenticationProperties { RedirectUri = TeacherSignIn.GetTeacherPage(app.Configuration) },
            [GoogleDefaults.AuthenticationScheme]));

        app.MapGet("/teacher", async (ClaimsPrincipal user) => Results.Ok(new
        {
            isSignedIn = TeacherAccess.GetGoogleId(user) is not null,
            isInvited = await teacherAccess.IsInvited(user),
        }));

        // The invitation is kept in the sign-in cookie. Nothing is saved in the database until the teacher creates a class.
        app.MapPost("/teacher/invite", async (HttpContext context, InviteRequest body) =>
        {
            var googleId = TeacherAccess.GetGoogleId(context.User);
            if (googleId is null)
            {
                return Answers.Refuse(StatusCodes.Status401Unauthorized, "Sign in first.");
            }
            if (wrongCodeLimit.MustWait(context.Request))
            {
                return Answers.Refuse(StatusCodes.Status429TooManyRequests, "Too many wrong codes. Wait 10 minutes and try again.");
            }
            if (!inviteCode.Matches(body.InviteCode))
            {
                wrongCodeLimit.CountWrongCode(context.Request);
                return Answers.Refuse(StatusCodes.Status403Forbidden, "This invite code doesn't work. Check it and try again.");
            }

            await context.SignInAsync(TeacherAccess.CreateInvitedTeacher(googleId));
            return Results.NoContent();
        });

        app.MapPost("/teacher/sign-out", async (HttpContext context) =>
        {
            await context.SignOutAsync();
            return Results.NoContent();
        });
    }
}
