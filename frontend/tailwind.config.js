/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{html,ts}'],
  theme: {
    extend: {
      colors: {
        obsidian: {
          DEFAULT: '#090B10',
          card: '#11151F',
          lift: '#161C29',
        },
        mint: {
          DEFAULT: '#14F195',
          deep: '#10B981',
        },
        sol: {
          DEFAULT: '#9945FF',
          soft: '#8B5CF6',
        },
        ember: '#F59E0B',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
      boxShadow: {
        glow: '0 0 40px -8px rgba(20, 241, 149, 0.35)',
        'glow-violet': '0 0 40px -8px rgba(153, 69, 255, 0.35)',
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
    },
  },
  plugins: [],
};
