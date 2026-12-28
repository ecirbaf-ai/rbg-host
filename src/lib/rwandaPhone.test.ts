import { describe, expect, it } from 'vitest';
import { normalizeRwandaPhone } from './rwandaPhone';

describe('normalizeRwandaPhone', () => {
  it.each([
    ['0721234567', '+250721234567'],
    ['073 123 4567', '+250731234567'],
    ['0781234567', '+250781234567'],
    ['079-123-4567', '+250791234567'],
  ])('normalizes local format %s', (input, expected) => {
    expect(normalizeRwandaPhone(input)).toEqual({ ok: true, normalized: expected });
  });

  it.each([
    ['+250721234567', '+250721234567'],
    ['+250 73 123 4567', '+250731234567'],
  ])('normalizes plus-country-code format %s', (input, expected) => {
    expect(normalizeRwandaPhone(input)).toEqual({ ok: true, normalized: expected });
  });

  it.each([
    ['250721234567', '+250721234567'],
    ['250 78 123 4567', '+250781234567'],
  ])('normalizes country-code format %s', (input, expected) => {
    expect(normalizeRwandaPhone(input)).toEqual({ ok: true, normalized: expected });
  });

  it.each([
    ['0771234567', 'supported Rwanda mobile prefix'],
    ['0711234567', 'supported Rwanda mobile prefix'],
    ['078123456', '10 digits'],
    ['25078123456', '10 digits'],
    ['+25078123456789', '10 digits'],
    ['1234567890', 'starting with 07'],
  ])('rejects invalid number %s', (input, expectedErrorText) => {
    const result = normalizeRwandaPhone(input);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain(expectedErrorText);
  });
});
