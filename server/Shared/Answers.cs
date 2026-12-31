/// <summary>Answers that several parts of the server send.</summary>
static class Answers
{
    /// <summary>Says no, with a message that a page can show.</summary>
    public static IResult Refuse(int statusCode, string message) => Results.Json(new { message }, statusCode: statusCode);
}
