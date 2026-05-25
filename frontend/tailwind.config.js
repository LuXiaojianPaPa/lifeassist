/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          50: '#f7f5f0',
          100: '#ede8dc',
          200: '#dcd1b8',
          300: '#c7b48e',
          400: '#b69b6d',
          500: '#a98858',
          600: '#8e6f4a',
          700: '#73573d',
          800: '#5e4736',
          900: '#4d3c30',
        },
      },
    },
  },
  plugins: [],
}
