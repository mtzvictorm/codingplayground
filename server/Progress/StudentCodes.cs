using System.Security.Cryptography;
using System.Text;

/// <summary>Scrambles student codes, so the database never holds a code that someone could use.</summary>
class StudentCodes
{
    const int MinKeyLength = 32;

    readonly byte[] key;

    /// <summary>The key is a long secret kept outside the database. Without it, nobody can test guesses against a stolen database.</summary>
    public StudentCodes(string? secretKey)
    {
        if (secretKey is null || secretKey.Length < MinKeyLength)
        {
            throw new ArgumentException($"StudentCodeKey must be set to a secret of at least {MinKeyLength} characters.");
        }
        key = Encoding.UTF8.GetBytes(secretKey);
    }

    /// <summary>Turns a code into 32 bytes that can't be turned back. The same code always gives the same bytes.</summary>
    public byte[] Hash(string code)
    {
        // Students may type small letters, or leave out the dash.
        var plainCode = code.Replace("-", "").Replace(" ", "").ToUpperInvariant();
        return HMACSHA256.HashData(key, Encoding.UTF8.GetBytes(plainCode));
    }
}
