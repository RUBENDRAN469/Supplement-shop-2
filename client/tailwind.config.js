/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        surface: {
          primary: '#FFFFFF',
          secondary: '#F5F5F5',
          dark: '#171717',
        },
        accent: {
          yellow: '#EAB308',
          yellowSoft: '#FDE68A',
          yellowLight: '#FFF6C7',
        },
        ink: {
          primary: '#171717',
          secondary: '#555555',
        },
        line: {
          DEFAULT: '#E5E5E5',
        },
      },
      fontFamily: {
        heading: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
