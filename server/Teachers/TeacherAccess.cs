using System.Security.Claims;

/// <summary>Answers two questions about a visitor: who is it, and may they create classes?</summary>
class TeacherAccess(TeacherTable teacherTable)
{
    const string InvitedClaim = "invited";

    /// <summary>Returns the ID number Google gave the teacher, or null if nobody is signed in.</summary>
    public static string? GetGoogleId(ClaimsPrincipal user) => user.FindFirstValue(ClaimTypes.NameIdentifier);

    /// <summary>Makes a sign-in that remembers the teacher entered the invite code.</summary>
    public static ClaimsPrincipal CreateInvitedTeacher(string googleId)
    {
        Claim[] claims = [new(ClaimTypes.NameIdentifier, googleId), new(InvitedClaim, "yes")];
        return new ClaimsPrincipal(new ClaimsIdentity(claims, "Google"));
    }

    /// <summary>Says whether the teacher entered the invite code. A teacher who already has a class doesn't need it again.</summary>
    public async Task<bool> IsInvited(ClaimsPrincipal user)
    {
        var googleId = GetGoogleId(user);
        if (googleId is null)
        {
            return false;
        }
        return user.HasClaim(claim => claim.Type == InvitedClaim) || await teacherTable.HasTeacher(googleId);
    }
}
