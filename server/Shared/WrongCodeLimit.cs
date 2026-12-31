using System.Collections.Concurrent;

/// <summary>
/// Makes an internet address wait after too many wrong codes, so nobody can guess codes quickly.
/// The addresses are kept in memory only. They are never saved, and are forgotten when the server stops.
/// </summary>
class WrongCodeLimit
{
    // A whole school can share one address, so this leaves room for many typing mistakes.
    const int MaxWrongCodes = 100;
    static readonly TimeSpan CountingTime = TimeSpan.FromMinutes(10);

    readonly ConcurrentDictionary<string, WrongCodes> wrongCodesByAddress = new();

    public bool MustWait(HttpRequest request) =>
        wrongCodesByAddress.TryGetValue(GetInternetAddress(request), out var wrongCodes)
        && !wrongCodes.IsOver
        && wrongCodes.Count >= MaxWrongCodes;

    public void CountWrongCode(HttpRequest request)
    {
        ForgetOldAddresses();
        wrongCodesByAddress.AddOrUpdate(
            GetInternetAddress(request),
            _ => new WrongCodes(1, DateTime.UtcNow + CountingTime),
            (_, wrongCodes) => wrongCodes with { Count = wrongCodes.Count + 1 });
    }

    void ForgetOldAddresses()
    {
        foreach (var (address, wrongCodes) in wrongCodesByAddress)
        {
            if (wrongCodes.IsOver)
            {
                wrongCodesByAddress.TryRemove(address, out _);
            }
        }
    }

    // Cloudflare Tunnel runs on this computer, so every visitor seems to come from here.
    // It puts the visitor's real address in this header. Nobody else can reach the server to fake it.
    static string GetInternetAddress(HttpRequest request)
    {
        var cloudflareAddress = request.Headers["CF-Connecting-IP"].ToString();
        return cloudflareAddress != "" ? cloudflareAddress : $"{request.HttpContext.Connection.RemoteIpAddress}";
    }

    record WrongCodes(int Count, DateTime EndsAt)
    {
        public bool IsOver => DateTime.UtcNow >= EndsAt;
    }
}
