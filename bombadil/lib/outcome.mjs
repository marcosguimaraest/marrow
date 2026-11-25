export const EXIT_CODES = {
  pass: 0,
  unexpectedViolation: 1,
  expectedViolationMissing: 2,
  setupFailure: 3,
};

/**
 * Bombadil v0.8.0 exits 2 for a property violation. Require the trace to
 * corroborate it, and surface other nonzero exits as runtime failures.
 */
export function evaluateOutcome({ expectViolation, violations, processStatus = 0 }) {
  const found = Array.isArray(violations) && violations.length > 0;
  if (processStatus !== 0 && !(processStatus === 2 && found)) {
    return { exitCode: EXIT_CODES.setupFailure, status: 'runtime-failure' };
  }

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
