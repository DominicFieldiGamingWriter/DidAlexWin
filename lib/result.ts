export function resultText(match: Record<string, unknown> | null) {
  if (!match) return "—";
  if (typeof match.eala_won === "boolean") return match.eala_won ? "YES" : "NO";
  const winner = Number(match.winner);
  const ealaIs1 = String(match.player_1) === "330332";
  return winner === (ealaIs1 ? 1 : 2) ? "YES" : "NO";
}
