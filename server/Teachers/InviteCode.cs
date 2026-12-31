using System.Security.Cryptography;
using System.Text;

/// <summary>The code a new teacher needs, so not everyone with a Google account can create classes.</summary>
class InviteCode
{
    const int MinLength = 12;

    readonly byte[] codeHash;

    public InviteCode(string? code)
    {
        if (code is null || code.Length < MinLength)
        {
            throw new ArgumentException($"TeacherInviteCode must be set to a code of at least {MinLength} characters.");
        }
        codeHash = Hash(code);
    }

    // FixedTimeEquals always takes the same time, so the time it takes doesn't show how close a guess was.
    public bool Matches(string? guess) =>
        guess is not null && CryptographicOperations.FixedTimeEquals(Hash(guess.Trim()), codeHash);

    static byte[] Hash(string code) => SHA256.HashData(Encoding.UTF8.GetBytes(code));
}
