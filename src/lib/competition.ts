// A display name can be shared or change during a season. Only provider IDs identify a competition.
type Fixture = { source: string; titleId: string; competitionId?: string; tournament: string };

export function competitionId(value: unknown): string | undefined {
  if (typeof value === "string" && /^[1-9]\d*$/.test(value)) value = Number(value);
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? String(value) : undefined;
}

export function competitionKey(row: Fixture) {
  const id = competitionId(row.competitionId);
  return id && `${row.source}:${row.titleId}:${id}`;
}

// Build from the whole game before applying day, search or status.
export function competitions(rows: readonly Fixture[], query: unknown) {
  const names = new Map<string, string>();
  for (const row of rows) {
    const key = competitionKey(row);
    if (key && !names.has(key)) names.set(key, row.tournament);
  }
  const options = Array.from(names, ([value, name]) => ({
    value, label: `${name} · ${value.replaceAll(":", " / ")}`,
  })).sort((a, b) => a.label.localeCompare(b.label));
  const selected = typeof query === "string" && names.has(query) ? query : undefined;
  return { options, selected };
}
