// Added to every student program. It writes a returned value as JSON, so the page can check it.
static class Harness
{
    const int DecimalPlaces = 6; // rounds away tiny errors, so 98.60000000000001 counts as 98.6

    public static string Json(object value)
    {
        if (value == null) return "null";
        if (value is bool flag) return flag ? "true" : "false";
        if (value is string || value is char) return Quote(value.ToString());
        if (value is double number) return WriteDouble(number);
        if (value is System.Collections.IEnumerable items) return WriteList(items);
        return Convert.ToString(value, System.Globalization.CultureInfo.InvariantCulture);
    }

    static string WriteDouble(double number)
    {
        if (!double.IsFinite(number)) return Quote(number.ToString());
        return Math.Round(number, DecimalPlaces).ToString(System.Globalization.CultureInfo.InvariantCulture);
    }

    static string WriteList(System.Collections.IEnumerable items)
    {
        var parts = new List<string>();
        foreach (var item in items) parts.Add(Json(item));
        return "[" + string.Join(",", parts) + "]";
    }

    static string Quote(string text)
    {
        var quoted = new System.Text.StringBuilder("\"");
        foreach (char character in text)
        {
            bool needsEscape = character == '"' || character == '\\' || character < 32 || character > 126;
            quoted.Append(needsEscape ? "\\u" + ((int)character).ToString("x4") : character.ToString());
        }
        return quoted.Append('"').ToString();
    }
}
