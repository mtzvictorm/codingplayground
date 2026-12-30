// The class server. It will save progress for students who join a class.
// The website works without it, so nobody needs this server or an account to practice.

const string LocalAddress = "http://localhost:5080";

var builder = WebApplication.CreateBuilder(args);

// "localhost" means only programs on this computer can reach the server.
// Starting it with --urls picks another address, which the tests do.
if (string.IsNullOrEmpty(builder.Configuration["urls"]))
{
    builder.WebHost.UseUrls(LocalAddress);
}

var app = builder.Build();

// When a browser asks for /status, the server sends back this object as JSON.
app.MapGet("/status", () => new { message = "I'm running" });

app.Run();
