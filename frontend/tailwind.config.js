/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        outfit: ['Outfit_400Regular'],
        'outfit-md': ['Outfit_500Medium'],
        'outfit-sb': ['Outfit_600SemiBold'],
        'outfit-b': ['Outfit_700Bold'],
      },
      colors: {
        bg: '#EEF5DC', 'bg-d': '#070B04',
        circle: '#C9DDA0', 'circle-d': '#2C4707',
        surface: '#FFFFFF', 'surface-d': '#181C16',
        line: '#C9DDA0', 'line-d': '#465923', 'edge-d': '#3B4E18',
        ink: '#17210F', 'ink-d': '#FFFFFF',
        muted: '#3F4A33', 'muted-d': '#B9C4AA',
        primary: '#548208', 'primary-d': '#9BCB3C',
        'on-primary-d': '#17210F',
        card: '#17210F', 'card-d': '#1F2D14', 'card-label': '#C9DDA0',
        nav: '#FFFFFF', 'nav-d': '#121A0C',
        danger: '#B42318', 'danger-d': '#F97066',
        'sk-base': '#DCE8C4', 'sk-base-d': '#2C3F1B',
        'sk-card': '#DCE8C4', 'sk-card-d': '#1F2D14',
        'sk-deep': '#C9DDA0', 'sk-deep-d': '#2C3F1B',
        'sk-inner': '#C9DDA0', 'sk-inner-d': '#1F2D14',
      },
    },
  },
  plugins: [],
};