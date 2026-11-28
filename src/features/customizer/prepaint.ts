import { applyThemeToRoot, readTheme } from './customizerSettings';

// Inline at build time so the first paint and React use the same storage and palette rules.
applyThemeToRoot(readTheme());
