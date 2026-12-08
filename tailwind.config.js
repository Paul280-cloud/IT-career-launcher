/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        surface: "#F7F8FA",
        "surface-container": "#E9ECF2",
        "on-surface": "#141A2E",
        "on-surface-variant": "#4B5468",
        primary: "#2451B8",
        "primary-dark": "#1A3C8F",
        accent: "#17A673",
        line: "#D4D9E3",
      },
    },
  },
  plugins: [],
};
