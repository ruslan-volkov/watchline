import type { Config } from 'tailwindcss';
import plugin from 'tailwindcss/plugin';

import { colorSchemeStyles, darkVariant, tailwindTheme } from './src/theme/tailwindTheme';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: ['variant', darkVariant],
  theme: { extend: tailwindTheme },
  plugins: [plugin(({ addBase }) => addBase(colorSchemeStyles))],
} satisfies Config;
