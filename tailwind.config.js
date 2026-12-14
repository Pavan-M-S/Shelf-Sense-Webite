/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      colors: {
        obsidian: {
          950: '#04080a',
          900: '#07111a',
          850: '#06161e',
          800: '#0a1d28',
          750: '#080c12',
        },
        cyanGlow: {
          400: '#00f0ff',
          300: '#67f7ff',
          500: '#00c8d6',
        },
        mintGlow: {
          400: '#34d399',
          300: '#6ee7b7',
        },
      },
      boxShadow: {
        'glass-sm': 'inset 0 1px 0 0 rgba(255,255,255,0.22), 0 10px 25px rgba(0,0,0,0.35)',
        'glass-lg': 'inset 0 1px 0 0 rgba(255,255,255,0.28), 0 20px 40px rgba(0,0,0,0.45)',
        'cyan-pulse': '0 0 28px -4px rgba(0, 240, 255, 0.45)',
        'mint-pulse': '0 0 24px -4px rgba(52, 211, 153, 0.4)',
      },
      animation: {
        'float-slow': 'floatSlow 7s ease-in-out infinite',
        'pulse-ring': 'pulseRing 3.2s cubic-bezier(0.24, 0, 0.38, 1) infinite',
        'scan-sweep': 'scanSweep 3.8s ease-in-out infinite',
      },
      keyframes: {
        floatSlow: {
          '0%, 100%': { transform: 'translate3d(0, 0px, 0)' },
          '50%': { transform: 'translate3d(0, -10px, 0)' },
        },
        pulseRing: {
          '0%': { transform: 'scale(0.82)', opacity: '0.75' },
          '75%, 100%': { transform: 'scale(1.42)', opacity: '0' },
        },
        scanSweep: {
          '0%, 100%': { transform: 'translateY(-18px)', opacity: '0.35' },
          '50%': { transform: 'translateY(18px)', opacity: '0.95' },
        },
      },
    },
  },
  plugins: [],
};
