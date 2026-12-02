/** Fraction exacte pour intégrer la production sans perte à chaque lecture. */
export class Fraction {
  readonly numerator: bigint;
  readonly denominator: bigint;

  constructor(numerator: number | bigint, denominator: number | bigint = 1n) {
    const n = BigInt(numerator);
    const d = BigInt(denominator);
    if (d === 0n) throw new RangeError("Dénominateur nul");
    let a = n < 0n ? -n : n;
    let b = d < 0n ? -d : d;
    while (b !== 0n) [a, b] = [b, a % b];
    this.numerator = (d < 0n ? -n : n) / a;
    this.denominator = (d < 0n ? -d : d) / a;
  }

  static parse(value: string) {
    if (value.includes("/")) {
      const [n, d] = value.split("/");
      return new Fraction(BigInt(n), BigInt(d));
    }
    const [digits, decimals = ""] = value.split(".");
    return new Fraction(BigInt(digits + decimals), 10n ** BigInt(decimals.length));
  }

  add(other: Fraction) {
    return new Fraction(this.numerator * other.denominator + other.numerator * this.denominator,
      this.denominator * other.denominator);
  }

  subtract(other: Fraction) {
    return this.add(new Fraction(-other.numerator, other.denominator));
  }

  multiply(other: Fraction) {
    return new Fraction(this.numerator * other.numerator, this.denominator * other.denominator);
  }

  divide(other: Fraction) {
    return new Fraction(this.numerator * other.denominator, this.denominator * other.numerator);
  }

  power(exponent: number): Fraction {
    if (exponent < 0) return new Fraction(this.denominator, this.numerator).power(-exponent);
    return new Fraction(this.numerator ** BigInt(exponent), this.denominator ** BigInt(exponent));
  }

  lessThan(other: Fraction) {
    return this.numerator * other.denominator < other.numerator * this.denominator;
  }

  floor() {
    const quotient = this.numerator / this.denominator;
    return this.numerator % this.denominator < 0n ? quotient - 1n : quotient;
  }

  ceil() {
    const quotient = this.numerator / this.denominator;
    return this.numerator % this.denominator > 0n ? quotient + 1n : quotient;
  }

  toString() {
    return this.denominator === 1n ? String(this.numerator) : `${this.numerator}/${this.denominator}`;
  }
}
