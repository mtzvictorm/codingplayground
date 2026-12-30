const TEST_INDENT = "      ";

/** Writes challenges as JSON with one test on each line, so the files are easy to read and compare. */
export function formatChallenges(challenges) {
  const formattedChallenges = challenges.map(formatChallenge);
  return `[\n${formattedChallenges.join(",\n")}\n]\n`;
}

function formatChallenge({ tests, ...details }) {
  const detailLines = Object.entries(details).map(([key, value]) => `    ${JSON.stringify(key)}: ${JSON.stringify(value)}`);
  const testLines = tests.map((test) => TEST_INDENT + JSON.stringify(test));
  const testList = `    "tests": [\n${testLines.join(",\n")}\n    ]`;

  return `  {\n${[...detailLines, testList].join(",\n")}\n  }`;
}
