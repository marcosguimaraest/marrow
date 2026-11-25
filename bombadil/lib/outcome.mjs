export const EXIT_CODES = {
  pass: 0,
  unexpectedViolation: 1,
  expectedViolationMissing: 2,
  setupFailure: 3,
};

/**
 * Bombadil exits 0 even when a property is violated, so the runner decides the
 * result from the trace instead of the child process status.
 */
export function evaluateOutcome({ expectViolation, violations }) {
  const found = Array.isArray(violations) && violations.length > 0;

  if (expectViolation && !found) {
    return {
      exitCode: EXIT_CODES.expectedViolationMissing,
      status: 'expected-violation-missing',
    };
  }

  if (!expectViolation && found) {
    return {
      exitCode: EXIT_CODES.unexpectedViolation,
      status: 'unexpected-violation',
    };
  }

  return {
    exitCode: EXIT_CODES.pass,
    status: found ? 'expected-violation-detected' : 'passed',
  };
}

export function parseTimeLimit(value) {
  const match = /^(\d+(?:\.\d+)?)(ms|s|m)?$/.exec(String(value).trim());
  if (!match) throw new Error(`Invalid time limit: ${value}`);
  const amount = Number(match[1]);
  const unit = match[2] ?? 's';
  if (unit === 'ms') return amount;
  if (unit === 'm') return amount * 60_000;
  return amount * 1000;
}
