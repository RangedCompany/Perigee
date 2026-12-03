const format = new Intl.NumberFormat("fr-FR");
const suffixes = ["", "k", "M", "Md", "T"];

export function exactAmount(value: string | bigint) {
  return format.format(BigInt(value));
}

export function compactAmount(value: string | bigint) {
  const amount = BigInt(value);
  const absolute = amount < 0n ? -amount : amount;
  const digits = String(absolute);
  let group = Math.floor((digits.length - 1) / 3);
  if (group === 0) return exactAmount(amount);
  const scale = 1000n ** BigInt(group);
  let hundredths = (absolute * 100n + scale / 2n) / scale;
  if (hundredths === 100_000n) {
    group += 1;
    hundredths = 100n;
  }
  const decimals = String(hundredths % 100n).padStart(2, "0").replace(/0+$/, "");
  return `${amount < 0n ? "-" : ""}${hundredths / 100n}${decimals ? `.${decimals}` : ""}${suffixes[group] ?? `e${3 * group}`}`;
}

export function roundRate(value: string) {
  const [numerator, denominator = 1n] = value.split("/").map(BigInt);
  const absolute = numerator < 0n ? -numerator : numerator;
  const rounded = (absolute + denominator / 2n) / denominator;
  return numerator < 0n ? -rounded : rounded;
}
