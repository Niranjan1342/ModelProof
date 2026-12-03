/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Professional Enterprise Color Palette
        surface: {
          bg: '#F3F5F8',        // Main background
          card: '#FFFFFF',      // White cards
          sidebar: '#172C49',   // Executive dark navy sidebar
          sidebarHover: '#1f385c',
          border: '#E2E8F0',    // Light borders
          subtle: '#F8FAFC',    // Subtle card headers/backgrounds
        },
        primary: {
          DEFAULT: '#355C85',   // Primary accent
          hover: '#2a4a6b',
          light: '#EBF2F8',
        },
        secondary: {
          DEFAULT: '#6C83A0',   // Secondary accent
          hover: '#596e87',
          light: '#F1F5F9',
        },
        success: {
          DEFAULT: '#26866A',   // Enterprise green
          light: '#EAF6F2',
          border: '#A7D9CB',
        },
        warning: {
          DEFAULT: '#D69A35',   // Warm amber warning
          light: '#FDF6EA',
          border: '#F4D49B',
        },
        error: {
          DEFAULT: '#C84B4B',   // Enterprise red
          light: '#FDF0F0',
          border: '#F0B3B3',
        },
        text: {
          primary: '#253449',   // Primary deep slate text
          secondary: '#64748B', // Secondary text
          muted: '#94A3B8',     // Muted text
        }
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'Consolas', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 3px 0 rgba(0, 0, 0, 0.05), 0 1px 2px -1px rgba(0, 0, 0, 0.05)',
        elevated: '0 4px 6px -1px rgba(0, 0, 0, 0.07), 0 2px 4px -2px rgba(0, 0, 0, 0.05)',
      }
    },
  },
  plugins: [],
}
