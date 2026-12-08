import type { Config } from 'tailwindcss';
import plugin from 'tailwindcss/plugin';

import { colorSchemeStyles, tailwindTheme } from './src/theme/tailwindTheme';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: { extend: tailwindTheme },
  plugins: [plugin(({ addBase }) => addBase(colorSchemeStyles))],
} satisfies Config;
