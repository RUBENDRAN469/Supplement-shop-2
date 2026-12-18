export function evaluatePasswordStrength(password = '') {
  const checks = [
    { key: 'length', label: 'At least 8 characters', passed: password.length >= 8 },
    { key: 'upper', label: 'One uppercase letter (A-Z)', passed: /[A-Z]/.test(password) },
    { key: 'lower', label: 'One lowercase letter (a-z)', passed: /[a-z]/.test(password) },
    { key: 'number', label: 'One number (0-9)', passed: /[0-9]/.test(password) },
    { key: 'special', label: 'One special character (!@#$...)', passed: /[^A-Za-z0-9]/.test(password) },
  ];

  const score = checks.filter((c) => c.passed).length;
  let label = 'Too Short';
  let barClass = 'bg-red-500';

  if (score === 5) {
    label = 'Strong';
    barClass = 'bg-emerald-600';
  } else if (score === 4) {
    label = 'Good';
    barClass = 'bg-accent-yellow';
  } else if (score >= 2) {
    label = 'Fair';
    barClass = 'bg-amber-500';
  } else if (password.length > 0) {
    label = 'Weak';
    barClass = 'bg-red-500';
  }

  return {
    checks,
    score,
    maxScore: checks.length,
    isStrong: score === checks.length,
    label,
    barClass,
  };
}
