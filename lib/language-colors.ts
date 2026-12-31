/** Common GitHub language colours, with a neutral fallback for unknown values. */
const LANGUAGE_COLORS: Record<string, string> = {
  Rust: '#dea584',
  HTML: '#e34c26',
  JavaScript: '#f1e05a',
  TypeScript: '#3178c6',
  Python: '#3572a5',
  Java: '#b07219',
  'C++': '#f34b7d',
  C: '#555555',
  'C#': '#178600',
  CSS: '#663399',
  Shell: '#89e051',
  Go: '#00add8',
  Ruby: '#701516',
  PHP: '#4f5d95',
  Swift: '#f05138',
  Kotlin: '#a97bff',
  Dart: '#00b4ab',
  Vue: '#41b883',
  Svelte: '#ff3e00',
  Fortran: '#4d41b1',
  Jupyter: '#da5b0b',
  'Jupyter Notebook': '#da5b0b',
  SCSS: '#c6538c',
  Solidity: '#aa6746',
  'Jinja': '#a52a22',
  'Shell Script': '#89e051',
};

export function languageColor(language: string | null | undefined): string {
  if (!language) return '#8b86a3';
  return LANGUAGE_COLORS[language] ?? '#8b86a3';
}

/** A deterministic hue from a repo name, used only for decorative covers. */
export function repoHue(name: string): number {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) % 360;
  }
  return hash;
}
