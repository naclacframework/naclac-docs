// Build-time loader that replaces @mintlify/components' `dedent` utility so
// code blocks keep exactly the indentation written in the source.

const EXPECTED_EXPORT = /export\s*\{\s*\w+\s+as\s+dedent\s*\}/;

const REPLACEMENT = `
export function dedent(text) {
  const lines = text.split("\\n");
  if (lines.length <= 1) return text;
  while (lines.length && lines[0].trim() === "") lines.shift();
  while (lines.length && lines[lines.length - 1].trim() === "") lines.pop();
  return lines.join("\\n");
}
`;

/**
 * Webpack-style loader. Receives the source of the package's dedent module
 * and returns a module with the same `dedent` export that only trims blank
 * leading and trailing lines. Throws when the module no longer has the
 * expected export so a package update cannot silently bypass the fix.
 */
module.exports = function keepIndentLoader(source) {
  if (!EXPECTED_EXPORT.test(source)) {
    throw new Error(
      "Naclac Error: @mintlify/components dedent module changed shape and can no longer be replaced. Update mdx/keep-indent-loader.cjs for the new version."
    );
  }
  return REPLACEMENT;
};
