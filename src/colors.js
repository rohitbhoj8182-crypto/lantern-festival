// Lantern colours: [shell, paper, glowing core] for the sky scene,
// plus sprite overrides and a swatch colour for the picker.
export const COLORS = {
  ember: { label: 'Ember', swatch: '#ff6a2b', sky: ['#c7361f', '#ff7b35', '#ffd56b'], glow: '255,150,60', sprite: { k: '#5a1a0e', R: '#e8432a', r: '#ff7a3a' } },
  gold: { label: 'Gold', swatch: '#ffc94a', sky: ['#c0761a', '#ffb23c', '#fff0a0'], glow: '255,200,90', sprite: { k: '#6a3a08', R: '#e8962a', r: '#ffc24a' } },
  rose: { label: 'Rose', swatch: '#ff7fa8', sky: ['#b02a5a', '#ff6f9a', '#ffd6e2'], glow: '255,120,170', sprite: { k: '#5a0e2a', R: '#e0457a', r: '#ff8fb0' } },
  moon: { label: 'Moon', swatch: '#b3a6ff', sky: ['#5a4fb0', '#9d8cff', '#f0eaff'], glow: '180,160,255', sprite: { k: '#2a2060', R: '#7d6ce0', r: '#b3a6ff' } },
}
export const COLOR_KEYS = Object.keys(COLORS)
