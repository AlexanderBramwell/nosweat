// Ratchet for Storybook axe results. The failing count can only go down,
// and a story that was passing cannot start failing.

export function compareAxeRatchet({ failingIds, loadFailureIds, baseline }) {
  const baselineIds = new Set(baseline.failingStoryIds);
  const newFailures = failingIds.filter((id) => !baselineIds.has(id));
  const overCount = failingIds.length > baseline.failingCount;
  const loadFailures = loadFailureIds.length > 0;
  return {
    ok: newFailures.length === 0 && !overCount && !loadFailures,
    failingCount: failingIds.length,
    baselineCount: baseline.failingCount,
    newFailures,
    overCount,
    loadFailureIds,
  };
}

export function formatAxeRatchetReport({ checked, failing, passing, baselineCount, newFailures, loadFailures }) {
  const lines = [
    `Stories tested: ${checked}`,
    `Passing: ${passing}`,
    `Failing: ${failing}`,
    `Ratchet limit: ${baselineCount}`,
  ];
  if (loadFailures.length > 0) {
    lines.push('Stories that failed to load:');
    for (const failure of loadFailures) {
      lines.push(`  ${failure.id}: ${failure.error}`);
    }
  }
  if (newFailures.length > 0) {
    lines.push('New failing stories:');
    for (const failure of newFailures) {
      const rules = (failure.violations || []).map((violation) => violation.id).join(', ') || 'unknown';
      lines.push(`  ${failure.id}: ${rules}`);
    }
  }
  return lines.join('\n');
}
