import assert from "node:assert";
import {it} from "vitest";
import {interpolateTransformCss, quantize} from "d3-interpolate";

// parseCss relies on a native DOMMatrix (available in browsers); Node does not
// provide one, so this self-contained test installs a minimal 2D affine shim.
class DOMMatrix {
  constructor(init) {
    this.a = 1; this.b = 0; this.c = 0; this.d = 1; this.e = 0; this.f = 0;
    this.isIdentity = true;
    if (init) this._parse(String(init));
  }
  _multiply(m) {
    const a = this.a, b = this.b, c = this.c, d = this.d, e = this.e, f = this.f;
    this.a = a * m.a + c * m.b;
    this.b = b * m.a + d * m.b;
    this.c = a * m.c + c * m.d;
    this.d = b * m.c + d * m.d;
    this.e = a * m.e + c * m.f + e;
    this.f = b * m.e + d * m.f + f;
    this.isIdentity = false;
  }
  _parse(value) {
    const re = /(\w+)\(\s*([^)]*)\)/g;
    let match;
    while ((match = re.exec(value))) {
      const fn = match[1];
      const args = match[2].split(",").map(s => parseFloat(String(s).trim()));
      const m = new DOMMatrix();
      if (fn === "translate") {
        m.e = args[0] || 0;
        m.f = args[1] || 0;
      } else if (fn === "translateX") {
        m.e = args[0] || 0;
      } else if (fn === "translateY") {
        m.f = args[0] || 0;
      } else if (fn === "rotate") {
        const rad = (args[0] || 0) * Math.PI / 180;
        const cos = Math.cos(rad), sin = Math.sin(rad);
        m.a = cos; m.b = sin; m.c = -sin; m.d = cos;
      } else if (fn === "scale") {
        m.a = args[0];
        m.d = args.length > 1 ? args[1] : args[0];
      } else if (fn === "scaleX") {
        m.a = args[0];
      } else if (fn === "scaleY") {
        m.d = args[0];
      } else {
        throw new Error("unsupported transform: " + fn);
      }
      m.isIdentity = false;
      this._multiply(m);
    }
  }
}
globalThis.DOMMatrix = DOMMatrix;

// The script (稿) keeps single-number scale; the cards (牌) carry two numbers.
const scriptStart = "translate(12px, 8px) rotate(90deg) scale(1)";
const scriptEnd = "translate(60px, 32px) rotate(90deg) scale(3)";

const cardSteps = [
  "translate(12px, 8px) rotate(90deg) scale(1,1)",
  "translate(18px, 11px) rotate(90deg) scale(1.25,1.25)",
  "translate(24px, 14px) rotate(90deg) scale(1.5,1.5)",
  "translate(30px, 17px) rotate(90deg) scale(1.75,1.75)",
  "translate(36px, 20px) rotate(90deg) scale(2,2)",
  "translate(42px, 23px) rotate(90deg) scale(2.25,2.25)",
  "translate(48px, 26px) rotate(90deg) scale(2.5,2.5)",
  "translate(54px, 29px) rotate(90deg) scale(2.75,2.75)",
  "translate(60px, 32px) rotate(90deg) scale(3,3)"
];

const interpolate = interpolateTransformCss(scriptStart, scriptEnd);

it("lays the two scripts out as nine card steps", () => {
  assert.deepStrictEqual(quantize(interpolate, 9), cardSteps);
});

it("keeps all nine steps on the board", () => {
  assert.strictEqual(quantize(interpolate, 9).length, 9);
});

it("opens and closes the sequence on the script endpoints, rewritten with two scale numbers", () => {
  assert.strictEqual(interpolate(0), "translate(12px, 8px) rotate(90deg) scale(1,1)");
  assert.strictEqual(interpolate(1), "translate(60px, 32px) rotate(90deg) scale(3,3)");
});

it("holds rotate(90deg) at every step while x and y keep moving", () => {
  const steps = quantize(interpolate, 9);
  assert.strictEqual(steps.filter(s => s.includes("rotate(90deg)")).length, 9);
  assert.ok(steps.every(s => !/rotate(?!\(90deg\))/.test(s)));
  assert.ok(steps.every(s => !s.includes("skew")));
});

it("walks the x axis 12..60 in eight equal jumps of 6", () => {
  const xs = [12, 18, 24, 30, 36, 42, 48, 54, 60];
  assert.deepStrictEqual(cardSteps.map(s => +/translate\((\d+)px/.exec(s)[1]), xs);
  assert.strictEqual(60 - 12, 6 * 8);
});

it("walks the y axis 8..32 in eight equal jumps of 3", () => {
  const ys = [8, 11, 14, 17, 20, 23, 26, 29, 32];
  assert.deepStrictEqual(cardSteps.map(s => +/,\s*(\d+)px\)/.exec(s)[1]), ys);
  assert.strictEqual(32 - 8, 3 * 8);
});

it("moves twice as far horizontally as vertically at every step", () => {
  const differences = [4, 7, 10, 13, 16, 19, 22, 25, 28];
  const xs = [12, 18, 24, 30, 36, 42, 48, 54, 60];
  const ys = [8, 11, 14, 17, 20, 23, 26, 29, 32];
  assert.deepStrictEqual(xs.map((x, i) => x - ys[i]), differences);
  assert.strictEqual(differences[8] - differences[0], 24);
});

it("scales both axes 1..3 in eight equal jumps of 0.25", () => {
  const scales = [1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 2.75, 3];
  assert.deepStrictEqual(cardSteps.map(s => +/scale\(([^,]+),/.exec(s)[1]), scales);
  assert.deepStrictEqual(cardSteps.map(s => +/scale\([^,]+,\s*([^)]+)\)/.exec(s)[1]), scales);
  assert.strictEqual(3 - 1, 0.25 * 8);
});

it("writes every scale as two identical numbers, comma with no space after it", () => {
  for (const step of cardSteps) {
    const match = /scale\(([^)]+)\)/.exec(step);
    const [first, second] = match[1].split(",");
    assert.strictEqual(second, first);
    assert.ok(!match[1].includes(", "));
  }
});

it("never puts single-number scale(1), scale(2) or scale(3) on a card", () => {
  for (const step of cardSteps) {
    assert.ok(!/scale\(\d+\)/.test(step));
  }
  assert.ok(!cardSteps.some(s => /scale\(1\)|scale\(2\)|scale\(3\)/.test(s)));
});

it("splits the journey into two equal halves around the middle step", () => {
  const middle = cardSteps[4];
  assert.strictEqual(middle, "translate(36px, 20px) rotate(90deg) scale(2,2)");
  assert.strictEqual(36 - 12, 60 - 36);
  assert.strictEqual(20 - 8, 32 - 20);
  assert.strictEqual(2 - 1, 3 - 2);
});

it("fills the eighth, three-eighth, five-eighth and seven-eighth scales with 0.25 steps", () => {
  assert.strictEqual(interpolate(1 / 8), "translate(18px, 11px) rotate(90deg) scale(1.25,1.25)");
  assert.strictEqual(interpolate(3 / 8), "translate(30px, 17px) rotate(90deg) scale(1.75,1.75)");
  assert.strictEqual(interpolate(5 / 8), "translate(42px, 23px) rotate(90deg) scale(2.25,2.25)");
  assert.strictEqual(interpolate(7 / 8), "translate(54px, 29px) rotate(90deg) scale(2.75,2.75)");
});
