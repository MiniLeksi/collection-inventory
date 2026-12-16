// Generates every app icon (Windows, Android, iPhone Home Screen, browser tab) from public/icon.png at build time.
// icon.png is the approved Nevermore symbol on a see-through square (docs/reference/brand, decision 104).
import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

const nearBlack = '#0f0d10'; // the icon's own background colour

export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    // The iPhone and "maskable" icons are cropped by the system, so they get the dark background.
    // Maskable: phones may crop to a circle of 80%, so the whole arch must fit inside it (padding 0.16 puts the farthest point 194 px from the centre of 512, inside the 205 px circle; measured).
    maskable: { ...minimal2023Preset.maskable, padding: 0.16, resizeOptions: { background: nearBlack } },
    apple: { ...minimal2023Preset.apple, padding: 0.1, resizeOptions: { background: nearBlack } },
  },
  images: ['public/icon.png'],
});
