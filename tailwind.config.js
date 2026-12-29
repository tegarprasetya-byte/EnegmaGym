/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        midnight: '#0D0F12',
        charcoal: '#171A20',
        darkgray: '#242830',
        limeaccent: '#C6F432',
        offwhite: '#F5F6F8',
        mutedgray: '#9299A5',
        successgreen: '#22C55E',
        warningorange: '#F59E0B',
        dangerred: '#EF4444',
      },
      fontFamily: {
        display: ['"Barlow Condensed"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        card: '12px',
      },
    },
  },
  plugins: [],
};
