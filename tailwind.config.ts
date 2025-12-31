// tailwind.config.ts
import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'selector', // or use 'class' in older Tailwind CSS versions (pre-3.4.1)
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      // Optionally extend colors for custom dark theme design
      colors: {
        // You can define colors for use in your dark theme here
        'dark-bg': '#121212',
        'dark-card': '#1e1e1e',
      }
    },
  },
  plugins: [],
};
export default config;