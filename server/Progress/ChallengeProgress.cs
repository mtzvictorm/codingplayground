/// <summary>A student's totals so far for one challenge. SolvedOn is empty until the challenge is solved.</summary>
record ChallengeProgress(string ChallengeId, int Tries, DateOnly? SolvedOn);

/// <summary>What a browser sends to save progress.</summary>
record SaveRequest(List<ChallengeProgress>? Progress);
