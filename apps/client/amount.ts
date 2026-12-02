const format = new Intl.NumberFormat("fr-FR");
const suffixes = ["", "k", "M", "Md", "T"];

export function exactAmount(value: string | bigint) {
  return format.format(BigInt(value));
}

export function compactAmount(value: string | bigint) {
  const amount = BigInt(value);
  const absolute = amount < 0n ? -amount : amount;
  const digits = String(absolute);
  const group = Math.floor((digits.length - 1) / 3);
  if (group === 0) return exactAmount(amount);
  const leading = digits.slice(0, digits.length - 3 * group);
  return `${amount < 0n ? "-" : ""}${leading}${suffixes[group] ?? `e${3 * group}`}`;
}
