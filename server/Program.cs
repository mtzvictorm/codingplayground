// The class server. It will save progress for students who join a class.
// The website works without it, so nobody needs this server or an account to practice.
using Npgsql;

const string LocalAddress = "http://localhost:5080";
const string MadeUpClassesCommand = "add-made-up-classes";

var builder = WebApplication.CreateBuilder(args);

// "localhost" means only programs on this computer can reach the server.
// Starting it with --urls picks another address, which the tests do.
if (string.IsNullOrEmpty(builder.Configuration["urls"]))
{
    builder.WebHost.UseUrls(LocalAddress);
}

var app = builder.Build();

// The connection string says where the database is. It never holds the password (see the README).
var connectionString = app.Configuration.GetConnectionString("ClassDatabase");
await using var database = string.IsNullOrEmpty(connectionString) ? null : NpgsqlDataSource.Create(connectionString);

if (database is null)
{
    Console.WriteLine("No database is set, so the server starts without one.");
}
else
{
    try
    {
        await DatabaseSetup.RunNewMigrations(database);
        await ChallengeList.Update(database);
    }
    catch (NpgsqlException error)
    {
        Console.Error.WriteLine($"The database isn't ready: {error.Message}");
        Console.Error.WriteLine("Check the steps under \"Set up the database\" in README.md.");
        return 1;
    }
}

if (args.Contains(MadeUpClassesCommand))
{
    return await AddMadeUpClasses();
}

// When a browser asks for /status, the server sends back this object as JSON.
app.MapGet("/status", () => new { message = "I'm running" });

app.Run();
return 0;

// Made-up classes must never reach a real database, so this works only while developing.
async Task<int> AddMadeUpClasses()
{
    if (database is null || !app.Environment.IsDevelopment())
    {
        Console.Error.WriteLine("Made-up classes can only be added to a database on your own computer.");
        return 1;
    }

    await DatabaseSetup.AddMadeUpClasses(database);
    Console.WriteLine("Added 2 made-up classes with 30 seats each.");
    return 0;
}
