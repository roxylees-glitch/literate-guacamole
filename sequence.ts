export type LocalAnswer = { answer: string; explanation: string; rule: string; source: 'local' };
export type SequenceDecision = { result: LocalAnswer | null; reason: string; sequence: (number | null)[] };
const close = (a: number, b: number) => Math.abs(a - b) <= 1e-7 * Math.max(1, Math.abs(a), Math.abs(b));
const constant = (a: number[]) => a.length >= 3 && a.every((x) => close(x, a[0] ?? NaN));
const differences = (a: number[]) => a.slice(1).map((x, i) => x - (a[i] ?? NaN));
const format = (n: number) => Number(n.toFixed(8)).toLocaleString('en-US', { maximumFractionDigits: 8 });
const local = (n: number, rule: string, explanation: string): LocalAnswer => ({ answer: format(n), rule, explanation, source: 'local' });

export function parseSequence(text: string): (number | null)[] | null {
  const clean = text.trim().replace(/−/g, '-').replace(/^sequence\s*:\s*/i, '');
  if (!clean || clean.split(/\n/).filter((line) => line.trim()).length > 1) return null;
  const token = /[+-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|[?□_]/g;
  const matches = [...clean.matchAll(token)];
  if (clean.replace(token, '').replace(/[\s,;()[\]→]/g, '') !== '') return null;
  const values = matches.map(([value]) => /^[?□_]$/.test(value) ? null : Number(value.replaceAll(',', '')));
  if (values.length > 40 || values.some((v) => v !== null && (!Number.isFinite(v) || Math.abs(v) > 1e12))) return null;
  if (values.filter((v) => v === null).length > 1) return null;
  return values;
}

export function solveLocally(text: string, confidence = 100): SequenceDecision {
  const sequence = parseSequence(text);
  const fail = (reason: string): SequenceDecision => ({ result: null, reason, sequence: sequence ?? [] });
  if (confidence < 80) return fail('The image reading needs a closer look.');
  if (!sequence) return fail('This question needs more than a plain number-sequence check.');
  let gap = sequence.indexOf(null);
  const terms = [...sequence];
  if (gap === terms.length - 1) { terms.pop(); gap = -1; }
  const known = terms.filter((x): x is number => x !== null);
  if (known.length < 4) return fail('There are too few terms to establish a reliable pattern.');
  const candidates: LocalAnswer[] = [];
  if (gap >= 0) {
    // Only fill an internal gap when all known terms agree with a single arithmetic/geometric rule.
    const firstIndex = terms.findIndex((x) => x !== null);
    const first = terms[firstIndex];
    if (first === null || first === undefined) return fail('The sequence is incomplete.');
    const pairs = terms.map((x, i) => ({ x, i })).filter((p): p is { x: number; i: number } => p.x !== null);
    const next = pairs[1];
    if (next) {
      const step = (next.x - first) / (next.i - firstIndex);
      if (pairs.every(({ x, i }) => close(x, first + step * (i - firstIndex)))) candidates.push(local(first + step * (gap - firstIndex), 'Arithmetic sequence', `Each position adds ${format(step)}. The missing term is ${format(first + step * (gap - firstIndex))}.`));
      const adjacent = pairs.find((p, i) => i > 0 && p.i === (pairs[i - 1]?.i ?? -2) + 1 && (pairs[i - 1]?.x ?? 0) !== 0);
      if (adjacent) {
        const previous = pairs.find((p) => p.i === adjacent.i - 1);
        const ratio = adjacent.x / (previous?.x ?? NaN);
        if (Number.isFinite(ratio) && pairs.every(({ x, i }) => close(x, first * ratio ** (i - firstIndex)))) candidates.push(local(first * ratio ** (gap - firstIndex), 'Geometric sequence', `Each position multiplies by ${format(ratio)}.`));
      }
    }
  } else {
    const a = known;
    const last = a.at(-1) ?? NaN;
    let level = a;
    const levels = [a];
    for (let order = 1; order <= 3; order++) {
      level = differences(level); levels.push(level);
      if (constant(level)) {
        let carry = level[0] ?? NaN;
        for (let j = order - 1; j >= 0; j--) carry += levels[j]?.at(-1) ?? NaN;
        const rule = order === 1 ? 'Arithmetic sequence' : `Constant ${order === 2 ? 'second' : 'third'} differences`;
        candidates.push(local(carry, rule, order === 1 ? `Add ${format(level[0] ?? 0)} each time: ${format(last)} + ${format(level[0] ?? 0)} = ${format(carry)}.` : `The ${order === 2 ? 'second' : 'third'} differences stay at ${format(level[0] ?? 0)}. Continuing the differences gives ${format(carry)}.`));
        break;
      }
    }
    if (a.slice(0, -1).every((x) => x !== 0)) {
      const ratios = a.slice(1).map((x, i) => x / (a[i] ?? NaN));
      if (constant(ratios)) candidates.push(local(last * (ratios[0] ?? NaN), 'Geometric sequence', `Multiply by ${format(ratios[0] ?? 0)} each time: ${format(last)} × ${format(ratios[0] ?? 0)} = ${format(last * (ratios[0] ?? NaN))}.`));
    }
    if (a.length >= 5 && a.slice(2).every((x, i) => close(x, (a[i] ?? NaN) + (a[i + 1] ?? NaN)))) candidates.push(local(last + (a.at(-2) ?? NaN), 'Sum of previous two', `Each term adds the previous two: ${format(a.at(-2) ?? 0)} + ${format(last)} = ${format(last + (a.at(-2) ?? NaN))}.`));
    const df = differences(a);
    if (a.length >= 5 && df.slice(0, -1).every((x) => x !== 0)) {
      const growth = df.slice(1).map((x, i) => x / (df[i] ?? NaN));
      if (constant(growth)) {
        const value = last + (df.at(-1) ?? NaN) * (growth[0] ?? NaN);
        candidates.push(local(value, 'Geometrically growing differences', `The gaps multiply by ${format(growth[0] ?? 0)}. Add the next gap to get ${format(value)}.`));
      }
    }
    if (a.length >= 5 && a.slice(0, -1).every((x) => x !== 0)) {
      const ratios = a.slice(1).map((x, i) => x / (a[i] ?? NaN));
      const growth = differences(ratios);
      if (constant(growth) && !close(growth[0] ?? 0, 0)) {
        const ratio = (ratios.at(-1) ?? NaN) + (growth[0] ?? NaN);
        candidates.push(local(last * ratio, 'Increasing multiplier', `The multiplier increases by ${format(growth[0] ?? 0)}. The next multiplier is ${format(ratio)}.`));
      }
    }
    if (a.length >= 6) {
      const branches = [a.filter((_, i) => i % 2 === 0), a.filter((_, i) => i % 2 === 1)];
      const steps = branches.map((b) => differences(b));
      if (steps.every((d) => d.length >= 2 && d.every((x) => close(x, d[0] ?? NaN)))) {
        const branch = a.length % 2;
        const value = (branches[branch]?.at(-1) ?? NaN) + (steps[branch]?.[0] ?? NaN);
        candidates.push(local(value, 'Two interleaved sequences', `Odd and even positions follow separate arithmetic sequences. Continue the ${branch === 0 ? 'odd' : 'even'} positions by adding ${format(steps[branch]?.[0] ?? 0)}.`));
      }
    }
  }
  const valid = candidates.filter((c) => Number.isFinite(Number(c.answer.replaceAll(',', ''))));
  if (!valid.length) return fail('No sufficiently supported simple pattern was found.');
  const first = valid[0];
  if (!first || valid.some((c) => c.answer !== first.answer)) return fail('More than one supported pattern gives a different answer.');
  return { result: first, reason: '', sequence };
}

export function reasoningEffort(text: string, hasImage: boolean): 'low' | 'medium' | 'high' {
  if (hasImage || text.length > 650 || /multi.step|diagram|matrix|arrange|seating|probability/i.test(text)) return 'high';
  return text.length < 120 ? 'low' : 'medium';
}
