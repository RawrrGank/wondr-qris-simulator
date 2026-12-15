/** @type {import('tailwindcss').Config} */
export default { content: { relative: true, files: ['./index.html', './src/**/*.{ts,tsx}'] }, theme: { extend: { colors: { wondr: { teal: '#3DD5D0', ink: '#12302D', lime: '#D7E84A', orange: '#E2600F', mut: '#4E605E', line: '#DCE5E4', soft: '#F1F3F3' } }, fontFamily: { sans: ['Plus Jakarta Sans', 'sans-serif'] } } }, plugins: [] };
