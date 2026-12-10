import { describe, it, expect } from 'vitest';
import { configJsonSchema, configSchemaJson } from '../src/json-schema.ts';

describe('config JSON schema', () => {
  it('is valid, self-describing JSON', () => {
    const parsed = JSON.parse(configSchemaJson());
    expect(parsed.$schema).toContain('json-schema.org');
    expect(parsed.title).toBe('PerfDocs config');
  });

  it('documents every top-level config section and forbids unknown keys', () => {
    expect(Object.keys(configJsonSchema.properties).sort()).toEqual([
      '$schema',
      'build',
      'i18n',
      'markdown',
      'plugins',
      'site',
      'theme',
      'user',
    ]);
    expect(configJsonSchema.additionalProperties).toBe(false);
    expect(configJsonSchema.properties.build.properties.inlineAssets.type).toBe('boolean');
    expect(configJsonSchema.properties.build.properties.csp.type).toBe('string');
  });
});
