using System.Reflection;
using System.Runtime.InteropServices.JavaScript;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;

// Compiles and runs one C# program at a time inside the browser. Called from src/workers/csharpWorker.js.
internal static partial class Runner
{
    static readonly List<MetadataReference> References = [];

    static readonly CSharpCompilationOptions Options =
        new(OutputKind.ConsoleApplication, optimizationLevel: OptimizationLevel.Release, concurrentBuild: false);

    static byte[]? compiled;

    static void Main() { }

    /// Adds a reference file, which tells the compiler what is in one part of the C# library.
    [JSExport]
    internal static void AddReference(byte[] referenceFile) =>
        References.Add(MetadataReference.CreateFromImage(referenceFile));

    /// Returns the compile errors as JSON. An empty list means Run can be called.
    [JSExport]
    internal static string Compile(string code)
    {
        var compilation = CSharpCompilation.Create("Student" + Guid.NewGuid().ToString("N"),
            [CSharpSyntaxTree.ParseText(code)], References, Options);
        using var output = new MemoryStream();
        var result = compilation.Emit(output);
        compiled = result.Success ? output.ToArray() : null;
        var errors = result.Diagnostics.Where(d => d.Severity == DiagnosticSeverity.Error)
            .Select(d => new Error(d.Id, d.GetMessage(), d.Location.SourceSpan.Start)).ToArray();
        return JsonSerializer.Serialize(errors, JsonContext.Default.ErrorArray);
    }

    /// Runs the last compiled program and returns everything it printed.
    [JSExport]
    internal static string Run()
    {
        var output = new StringWriter { NewLine = "\n" };
        var original = Console.Out;
        Console.SetOut(output);
        try
        {
            var main = Assembly.Load(compiled!).EntryPoint!;
            main.Invoke(null, main.GetParameters().Length == 0 ? null : [Array.Empty<string>()]);
        }
        finally { Console.SetOut(original); }
        return output.ToString();
    }
}

internal sealed record Error(string Id, string Message, int Start);

[JsonSourceGenerationOptions(PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase)]
[JsonSerializable(typeof(Error[]))]
internal sealed partial class JsonContext : JsonSerializerContext;
