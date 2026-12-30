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

    public bool MustWait(string address) =>
        wrongCodesByAddress.TryGetValue(address, out var wrongCodes)
        && !wrongCodes.IsOver
        && wrongCodes.Count >= MaxWrongCodes;

    public void CountWrongCode(string address)
    {
        ForgetOldAddresses();
        wrongCodesByAddress.AddOrUpdate(
            address,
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

    record WrongCodes(int Count, DateTime EndsAt)
    {
        public bool IsOver => DateTime.UtcNow >= EndsAt;
    }
}
