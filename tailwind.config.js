/** @type {import('tailwindcss').Config} */
const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        surface: token("surface"),
        card: token("card"),
        "surface-container": token("surface-container"),
        "on-surface": token("on-surface"),
        "on-surface-variant": token("on-surface-variant"),
        primary: token("primary"),
        "primary-dark": token("primary-dark"),
        accent: token("accent"),
        line: token("line"),
        "input-border": token("input-border"),
        danger: token("danger"),
      },
    },
  },
  plugins: [],
};
