// Generates every app icon (Windows, Android, iPhone Home Screen, browser tab) from public/icon.svg at build time.
import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

const teal = '#0E6B58';

export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    // The iPhone and "maskable" icons are cropped by the system, so they get a teal background instead of white.
    // Less padding than the preset's default, because icon.svg already has its own margin around the books.
    maskable: { ...minimal2023Preset.maskable, padding: 0.12, resizeOptions: { background: teal } },
    apple: { ...minimal2023Preset.apple, padding: 0.04, resizeOptions: { background: teal } },
  },
  images: ['public/icon.svg'],
});
