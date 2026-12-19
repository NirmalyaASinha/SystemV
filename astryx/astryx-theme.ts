// SystemV Theme Definition extending Matcha Light & Pitch-Black Dark
import { defineTheme } from '@astryxdesign/core/theme';
import { matchaTheme } from '@astryxdesign/theme-matcha';

export const systemvMatchaTheme = defineTheme({
  extends: matchaTheme,
  tokens: {
    color: {
      accent: ['#047857', '#10b981'],
      accentHover: ['#065f46', '#059669'],
      backgroundCanvas: ['#f3faf7', '#000000'],
      backgroundSurface: ['#ffffff', '#060908'],
      textPrimary: ['#0f172a', '#f4f7f5'],
    },
    radius: {
      element: '8px',
      content: '12px',
      container: '16px',
    },
  },
});
