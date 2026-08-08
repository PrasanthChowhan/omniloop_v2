// template.test.ts
// Replace with actual testing framework e.g., Jest or Vitest

import { formatTemplateString } from '../src/utils/template.util';

describe('Template Util', () => {
  it('should format string correctly', () => {
    const result = formatTemplateString('  HELLO  ');
    if (result !== 'hello') {
      throw new Error('Test failed');
    }
  });
});
