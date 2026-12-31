using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;

/// <summary>
/// Lets teachers sign in with Google. Google checks the password, and tells this server only an ID number.
/// The ID number stays in an encrypted cookie in the teacher's browser until they sign out.
/// </summary>
static class TeacherSignIn
{
    const string GoogleSettings = "Google";
    static readonly TimeSpan SignInTime = TimeSpan.FromHours(8); // one school day

    /// <summary>Says whether this server has a Google key. Without one, there is no teacher sign-in.</summary>
    public static bool IsSet(IConfiguration configuration) =>
        !string.IsNullOrEmpty(configuration[$"{GoogleSettings}:ClientId"]);

    /// <summary>Returns the teacher page, where a teacher goes after signing in, whether it worked or not.</summary>
    public static string GetTeacherPage(IConfiguration configuration) => $"{configuration["WebsiteAddress"]}/#/teacher";

    /// <summary>Stops the server from starting with only some of the sign-in settings.</summary>
    public static void CheckSettings(IConfiguration configuration)
    {
        if (string.IsNullOrEmpty(configuration[$"{GoogleSettings}:ClientSecret"]))
        {
            throw new ArgumentException("Google:ClientId is set, but Google:ClientSecret is missing.");
        }
        if (string.IsNullOrEmpty(configuration["WebsiteAddress"]))
        {
            throw new ArgumentException("WebsiteAddress is missing. Without it, teachers can't return to the website after they sign in.");
        }
    }

    /// <summary>Adds Google sign-in to the server.</summary>
    public static void AddGoogle(WebApplicationBuilder builder)
    {
        var signIn = builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme);

        signIn.AddCookie(options =>
        {
            options.Cookie.Name = "Teacher";
            options.ExpireTimeSpan = SignInTime;
        });

        signIn.AddGoogle(options =>
        {
            // Reads the key. The tests also use these settings to replace Google with a stand-in.
            builder.Configuration.GetSection(GoogleSettings).Bind(options);

            // The package normally asks for the name and email too. "openid" gives only the ID number.
            options.Scope.Clear();
            options.Scope.Add("openid");
            options.ClaimActions.Clear();
            options.ClaimActions.MapJsonKey(ClaimTypes.NameIdentifier, "sub");

            // Teachers often share a computer, so always ask which account to use.
            options.AdditionalAuthorizationParameters["prompt"] = "select_account";

            // Browsers refuse the package's usual cookie setting on http://localhost.
            options.CorrelationCookie.SameSite = SameSiteMode.Lax;

            options.Events.OnRemoteFailure = ReturnWithoutSignIn;
        });
    }

    // This happens when a teacher presses Cancel, or when the Google key is wrong.
    static Task ReturnWithoutSignIn(RemoteFailureContext context)
    {
        var logger = context.HttpContext.RequestServices.GetRequiredService<ILoggerFactory>().CreateLogger("TeacherSignIn");
        logger.LogWarning("A teacher didn't finish signing in: {Reason}", context.Failure?.Message);

        var configuration = context.HttpContext.RequestServices.GetRequiredService<IConfiguration>();
        context.Response.Redirect(GetTeacherPage(configuration));
        context.HandleResponse();
        return Task.CompletedTask;
    }
}
