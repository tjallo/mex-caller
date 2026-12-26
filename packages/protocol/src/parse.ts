import { z } from 'zod';

// Zod is faster with `eval`, but the site's security policy forbids that.
z.config({ jitless: true });

/** The value when it fits the contract, otherwise null. */
export function parse<T extends z.ZodType>(schema: T, value: unknown): z.infer<T> | null {
  const result = schema.safeParse(value);
  return result.success ? result.data : null;
}

export function parseJson<T extends z.ZodType>(schema: T, text: string): z.infer<T> | null {
  try {
    return parse(schema, JSON.parse(text));
  } catch {
    return null;
  }
}
