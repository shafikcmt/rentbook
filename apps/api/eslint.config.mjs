import base from '@rentbook/config/eslint/base';

export default [
  ...base,
  {
    // Nest dependency injection needs runtime imports for constructor parameter types.
    // These options make typescript-eslint aware of decorator metadata so
    // consistent-type-imports does not ask for `import type` on injected classes.
    languageOptions: {
      parserOptions: { emitDecoratorMetadata: true, experimentalDecorators: true },
    },
  },
];
