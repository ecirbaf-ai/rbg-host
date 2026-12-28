/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: '#101D2C',
          50: '#E8ECF1',
          100: '#C9D2DD',
          200: '#929BA8',
          300: '#5A6B80',
          400: '#2E3B4E',
          500: '#1C2940',
          600: '#101D2C',
          700: '#0C1622',
          800: '#080F18',
          900: '#050A11',
        },
        charcoal: '#171C24',
        gold: {
          light: '#F0DFA8',
          DEFAULT: '#D6B15D',
          dark: '#B99745',
        },
        emerald: {
          light: '#0FA36F',
          DEFAULT: '#087A57',
          dark: '#0F5C44',
        },
        grey: {
          light: '#E5E8EC',
          DEFAULT: '#929BA8',
          dark: '#5A6B80',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
