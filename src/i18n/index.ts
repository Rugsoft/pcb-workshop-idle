import { ES_STRINGS } from './es';

export { ES_STRINGS };

export type TranslationKey = keyof typeof ES_STRINGS;
export type TranslationParams = Record<string, string | number>;

/**
 * Resolve a Spanish UI string and interpolate `{name}` placeholders.
 * Unknown placeholders are left intact so missing parameters are visible.
 */
export function t(key: TranslationKey, params?: TranslationParams): string {
  const template = ES_STRINGS[key] as string | undefined;
  // A missing key renders its own name instead of crashing or showing "undefined".
  if (template === undefined) return key;
  if (!params) return template;

  return template.replace(/\{(\w+)\}/g, (match: string, name: string) => {
    const value = params[name];
    return value === undefined ? match : String(value);
  });
}
