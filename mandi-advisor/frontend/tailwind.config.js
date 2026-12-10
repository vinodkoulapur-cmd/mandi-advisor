/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '"Plus Jakarta Sans"',
          '"Noto Sans Kannada"',
          '"Noto Sans Devanagari"',
          '"Noto Sans Telugu"',
          "system-ui",
          "-apple-system",
          "sans-serif",
        ],
      },
      colors: {
        agri: {
          50: "#f2f8f3",
          100: "#dff0e3",
          200: "#bfe0c7",
          300: "#8ec89e",
          400: "#54a86e",
          500: "#22c55e",
          600: "#16a34a",
          700: "#15803d",
          800: "#166534",
          900: "#14532d",
        },
        earth: {
          50: "#faf8f3",
          100: "#f1ece0",
          200: "#e2d7be",
          600: "#854d0e",
          700: "#713f12",
        },
      },
    },
  },
  plugins: [],
};
