using System.Security.Cryptography;
using System.Text;

/// <summary>Makes student codes and scrambles them, so the database never holds a code that someone could use.</summary>
class StudentCodes
{
    const int MinKeyLength = 32;

    // Without vowels, a code can't spell a word by accident. Look-alikes such as 0 and O are left out too.
    const string CodeCharacters = "23456789BCDFGHJKMNPQRSTVWXZ";
    const int HalfCodeLength = 5;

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

    /// <summary>Makes a random code, such as "K7M4Q-9XTRW". There are about 200 trillion possible codes.</summary>
    public static string Create() =>
        $"{RandomNumberGenerator.GetString(CodeCharacters, HalfCodeLength)}-{RandomNumberGenerator.GetString(CodeCharacters, HalfCodeLength)}";

    /// <summary>Turns a code into 32 bytes that can't be turned back. The same code always gives the same bytes.</summary>
    public byte[] Hash(string code)
    {
        // Students may type small letters, or leave out the dash.
        var plainCode = code.Replace("-", "").Replace(" ", "").ToUpperInvariant();
        return HMACSHA256.HashData(key, Encoding.UTF8.GetBytes(plainCode));
    }
}
