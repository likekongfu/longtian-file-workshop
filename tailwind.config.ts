import type { Config } from "tailwindcss";
export default { darkMode: "class", content: ["./app/**/*.{js,ts,jsx,tsx,mdx}","./components/**/*.{js,ts,jsx,tsx,mdx}"], theme: { extend: { colors: { primary: "#2168f3", ink: "#131b2c" }, boxShadow: { card: "0 8px 30px rgba(28, 52, 91, .07)" } } }, plugins: [] } satisfies Config;
