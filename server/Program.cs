// The class server. It saves progress for students who join a class.
// The website works without it, so nobody needs this server or an account to practice.
using Npgsql;

const string LocalAddress = "http://localhost:5080";
const string MadeUpClassesCommand = "add-made-up-classes";
const double HoursBetweenDeletions = 1;
const int MaxRequestBytes = 100_000; // progress for all 100 challenges needs less than 10,000

var builder = WebApplication.CreateBuilder(args);
builder.WebHost.ConfigureKestrel(options => options.Limits.MaxRequestBodySize = MaxRequestBytes);

// "localhost" means only programs on this computer can reach the server.
// Starting it with --urls picks another address, which the tests do.
if (string.IsNullOrEmpty(builder.Configuration["urls"]))
{
    builder.WebHost.UseUrls(LocalAddress);
}

// The address Google sends a teacher back to holds a one-time sign-in code, so don't write every address in the log.
builder.Logging.AddFilter("Microsoft.AspNetCore", LogLevel.Warning);

var isTeacherSignInOn = TeacherSignIn.IsSet(builder.Configuration);
if (isTeacherSignInOn)
{
    TeacherSignIn.AddGoogle(builder);
}

builder.Services.AddCors();

var app = builder.Build();

// Browsers let a page read answers from another address only if that address allows it. Only the website is allowed.
var websiteAddress = app.Configuration["WebsiteAddress"];
if (!string.IsNullOrEmpty(websiteAddress))
{
    app.UseCors(policy => policy.WithOrigins(websiteAddress).AllowCredentials().AllowAnyHeader().AllowAnyMethod());
}

// When a browser asks for /status, the server sends back this object as JSON.
app.MapGet("/status", () => new { message = "I'm running" });

// The connection string says where the database is. It never holds the password (see the README).
var connectionString = app.Configuration.GetConnectionString("ClassDatabase");
if (string.IsNullOrEmpty(connectionString))
{
    if (args.Contains(MadeUpClassesCommand))
    {
        return StopWithError("No database is set, so there is nowhere to add made-up classes.");
    }

    Console.WriteLine("No database is set, so only /status works.");
    app.Run();
    return 0;
}

try
{
    var studentCodes = new StudentCodes(app.Configuration["StudentCodeKey"]);
    await using var database = NpgsqlDataSource.Create(connectionString);
    await DatabaseSetup.RunNewMigrations(database);
    await ChallengeList.Update(database);

    if (args.Contains(MadeUpClassesCommand))
    {
        return await AddMadeUpClasses(database, studentCodes);
    }

    ProgressEndpoints.Map(app, new ProgressTable(database), studentCodes);
    if (isTeacherSignInOn)
    {
        TeacherSignIn.CheckSettings(app.Configuration);
        var teacherAccess = new TeacherAccess(new TeacherTable(database));
        TeacherEndpoints.Map(app, teacherAccess, new InviteCode(app.Configuration["TeacherInviteCode"]));
        ClassEndpoints.Map(app, new ClassTable(database), new ClassProgress(database), teacherAccess, studentCodes);
    }
    else
    {
        Console.WriteLine("Teacher sign-in is off, because no Google key is set.");
    }

    var expiredClasses = new ExpiredClasses(database, app.Logger);
    await expiredClasses.Delete();

    // The tests use this setting to wait less than an hour.
    var hoursBetween = app.Configuration.GetValue("HoursBetweenDeletions", HoursBetweenDeletions);
    var regularDeletion = expiredClasses.DeleteRegularly(TimeSpan.FromHours(hoursBetween), app.Lifetime.ApplicationStopping);

    await app.RunAsync();
    await regularDeletion; // lets a deletion that already started finish
    return 0;
}
catch (NpgsqlException error)
{
    return StopWithError($"The database isn't ready: {error.Message}\nCheck the steps under \"Set up the database\" in README.md.");
}
catch (ArgumentException error)
{
    return StopWithError(error.Message);
}

// Made-up classes must never reach a real database, so this works only while developing.
async Task<int> AddMadeUpClasses(NpgsqlDataSource database, StudentCodes studentCodes)
{
    if (!app.Environment.IsDevelopment())
    {
        return StopWithError("Made-up classes can only be added to a database on your own computer.");
    }

    await MadeUpClasses.Add(database, studentCodes);
    return 0;
}

int StopWithError(string message)
{
    Console.Error.WriteLine(message);
    return 1;
}
