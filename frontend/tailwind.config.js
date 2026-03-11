/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#f0f0f5',
          100: '#e0e0ec',
          200: '#c2c2d9',
          300: '#a3a3c6',
          400: '#8585b3',
          500: '#6c63ff',
          600: '#544cc4',
          700: '#3e378a',
          800: '#272351',
          900: '#1a1a2e',
        }
      }
    },
  },
  plugins: [],
}
