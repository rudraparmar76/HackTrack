/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Nunito', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Nunito', 'system-ui', '-apple-system', 'sans-serif'],
        script: ['Caveat', 'cursive'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        // Headspace / Calm Design Tokens
        headspace: {
          peach: "#FFEDD5",
          "peach-deep": "#FFE2C5",
          coral: "#F4A573",
          "coral-hover": "#E89460",
          ink: "#1B3A47",
          secondary: "#5C6B7A",
          muted: "#8C9BA8",
          lavender: "#B0A5D1",
          sage: "#9DB67A",
          salmon: "#F5867B",
          card: "#FFFFFF",
          "card-tint": "rgba(255, 255, 255, 0.75)",
          border: "rgba(244, 165, 115, 0.25)",
        },
      },
      borderRadius: {
        sm: "16px",
        md: "24px",
        lg: "32px",
        xl: "40px",
        pill: "9999px",
      },
      boxShadow: {
        warm: "0 8px 24px rgba(244, 165, 115, 0.20)",
        "warm-lg": "0 16px 36px rgba(244, 165, 115, 0.25)",
        "warm-soft": "0 4px 16px rgba(244, 165, 115, 0.12)",
        "warm-hover": "0 12px 30px rgba(244, 165, 115, 0.28)",
      },
      keyframes: {
        breathe: {
          "0%, 100%": { transform: "scale(1)", opacity: "0.95" },
          "50%": { transform: "scale(1.08)", opacity: "1" },
        },
        "breathe-subtle": {
          "0%, 100%": { transform: "scale(1)" },
          "50%": { transform: "scale(1.03)" },
        },
        buoyant: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-8px)" },
        },
        "gentle-drift": {
          "0%, 100%": { transform: "translate(0, 0)" },
          "50%": { transform: "translate(10px, -10px)" },
        },
        "fade-in": {
          from: { opacity: "0", transform: "translateY(8px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        breathe: "breathe 4s ease-in-out infinite",
        "breathe-subtle": "breathe-subtle 3.5s ease-in-out infinite",
        buoyant: "buoyant 5s ease-in-out infinite",
        "gentle-drift": "gentle-drift 8s ease-in-out infinite",
        "fade-in": "fade-in 0.6s cubic-bezier(0.25, 1, 0.5, 1) forwards",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};
