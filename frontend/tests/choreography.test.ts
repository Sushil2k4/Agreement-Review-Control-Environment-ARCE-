import { expect, test } from "vitest";
import { travel, sequence } from "../src/choreography";
test("native travel handles short pages, bounce and overshoot", () => {
  expect([
    travel(-20, 250, 500),
    travel(150, 250, 0),
    travel(200, 250, 90),
    travel(20, 250, 80),
  ]).toEqual([0, 0, 1, 0.25]);
});
test("plates open then settle and scrub reversibly", () => {
  const stops = [0, 0.2, 0.45, 0.65, 0.8, 1];
  const samples = stops.map(sequence);
  expect(samples[0]).toEqual(samples[1]);
  expect(samples[3].gap).toBeGreaterThan(samples[2].gap);
  expect(samples[4].gap).toBeLessThan(samples[3].gap);
  expect(samples[5].settle).toBe(1);
  expect(stops.reverse().map(sequence).reverse()).toEqual(samples);
});
