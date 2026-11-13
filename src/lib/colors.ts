// Categorical slots in fixed order (validated dataviz palette, defined in globals.css).
// A person's color follows their position in the member list, never their rank in a chart.
// Past eight people, everyone shares the neutral "other" color.
export function memberColor(index: number) {
  return index >= 0 && index < 8 ? `var(--s${index + 1})` : "var(--s-other)";
}

export function colorMap(memberIds: number[]) {
  return new Map(memberIds.map((id, i) => [id, memberColor(i)]));
}
