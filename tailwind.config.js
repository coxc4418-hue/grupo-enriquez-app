/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Plus Jakarta Sans"', '"Inter"', 'system-ui', 'sans-serif'],
        sans: ['"Inter"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'Consolas', 'monospace'],
      },
      colors: {
        enriquez: {
          950: '#090d16',
          900: '#0f1624',
          800: '#162033',
          700: '#1f2d45',
          crimson: '#e11d48',
          amber: '#f59e0b',
        },
      },
    },
  },
  plugins: [],
};
