/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./src/**/*.{js,ts,jsx,tsx,html}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        gmail: {
          red: '#EA4335',
          darkRed: '#D93025',
          blue: '#1A73E8',
          yellow: '#FBBC04',
          green: '#34A853',
          grayBg: '#F6F8FC',
          hoverBg: '#F1F3F4',
          darkBg: '#202124',
          darkSurface: '#2D2E30',
          darkBorder: '#3C4043'
        }
      }
    },
  },
  plugins: [],
}
