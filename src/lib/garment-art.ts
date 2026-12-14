import type { ProductCategory } from "@/types";

function shadeHex(hex: string, percent: number): string {
  const clean = hex.replace("#", "");
  const num = parseInt(clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean, 16);
  const r = Math.min(255, Math.max(0, ((num >> 16) & 255) + Math.round((255 * percent) / 100)));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 255) + Math.round((255 * percent) / 100)));
  const b = Math.min(255, Math.max(0, (num & 255) + Math.round((255 * percent) / 100)));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

/**
 * Generates a crisp transparent SVG garment illustration suitable for both
 * storefront cards and live camera AR overlay.
 */
export function buildGarmentSvg(category: ProductCategory, colorHex: string): string {
  const base = colorHex || "#262626";
  const dark = shadeHex(base, -18);
  const darker = shadeHex(base, -32);
  const light = shadeHex(base, 14);

  let bodyPath = "";
  let details = "";

  switch (category) {
    case "t-shirts":
    case "polos":
    case "co-ords":
      bodyPath = `
        <path d="M125 60 L175 44 C185 68 215 68 225 44 L275 60 L345 128 L302 178 L272 152 L272 355 L128 355 L128 152 L98 178 L55 128 Z" fill="url(#garmentGrad)" stroke="${darker}" stroke-width="3" stroke-linejoin="round"/>
      `;
      details = `
        <path d="M172 45 C182 78 218 78 228 45" fill="none" stroke="${darker}" stroke-width="5"/>
        <path d="M128 152 L134 115" stroke="${dark}" stroke-width="2" opacity="0.5"/>
        <path d="M272 152 L266 115" stroke="${dark}" stroke-width="2" opacity="0.5"/>
        <line x1="130" y1="342" x2="270" y2="342" stroke="${dark}" stroke-width="1.5" stroke-dasharray="4 3" opacity="0.55"/>
      `;
      break;

    case "shirts":
      bodyPath = `
        <path d="M128 62 L174 42 L200 66 L226 42 L272 62 L352 146 L316 322 L286 312 L272 178 L272 362 L128 362 L128 178 L114 312 L84 322 L48 146 Z" fill="url(#garmentGrad)" stroke="${darker}" stroke-width="3" stroke-linejoin="round"/>
      `;
      details = `
        <polygon points="174,42 200,76 164,84" fill="${light}" stroke="${darker}" stroke-width="2"/>
        <polygon points="226,42 200,76 236,84" fill="${light}" stroke="${darker}" stroke-width="2"/>
        <line x1="200" y1="76" x2="200" y2="362" stroke="${darker}" stroke-width="2.5" opacity="0.7"/>
        <circle cx="200" cy="115" r="3" fill="${light}" stroke="${darker}" stroke-width="1"/>
        <circle cx="200" cy="160" r="3" fill="${light}" stroke="${darker}" stroke-width="1"/>
        <circle cx="200" cy="205" r="3" fill="${light}" stroke="${darker}" stroke-width="1"/>
        <circle cx="200" cy="250" r="3" fill="${light}" stroke="${darker}" stroke-width="1"/>
        <circle cx="200" cy="295" r="3" fill="${light}" stroke="${darker}" stroke-width="1"/>
        <rect x="218" y="138" width="36" height="40" rx="3" fill="${dark}" opacity="0.28" stroke="${darker}" stroke-width="1.5"/>
      `;
      break;

    case "hoodies":
      bodyPath = `
        <path d="M120 66 L160 44 C170 20 230 20 240 44 L280 66 L356 150 L322 330 L288 320 L276 186 L276 364 L124 364 L124 186 L112 320 L78 330 L44 150 Z" fill="url(#garmentGrad)" stroke="${darker}" stroke-width="3" stroke-linejoin="round"/>
      `;
      details = `
        <path d="M158 48 C172 92 228 92 242 48" fill="${dark}" opacity="0.45" stroke="${darker}" stroke-width="2.5"/>
        <line x1="186" y1="76" x2="184" y2="146" stroke="${light}" stroke-width="3" stroke-linecap="round"/>
        <line x1="214" y1="76" x2="216" y2="146" stroke="${light}" stroke-width="3" stroke-linecap="round"/>
        <path d="M148 250 L252 250 L264 316 L136 316 Z" fill="${dark}" opacity="0.3" stroke="${darker}" stroke-width="2" stroke-linejoin="round"/>
        <rect x="124" y="344" width="152" height="20" fill="${dark}" opacity="0.4"/>
      `;
      break;

    case "jackets":
      bodyPath = `
        <path d="M118 62 L172 40 L200 62 L228 40 L282 62 L358 148 L324 328 L290 318 L278 182 L278 360 L122 360 L122 182 L110 318 L76 328 L42 148 Z" fill="url(#garmentGrad)" stroke="${darker}" stroke-width="3.2" stroke-linejoin="round"/>
      `;
      details = `
        <line x1="200" y1="62" x2="200" y2="360" stroke="${darker}" stroke-width="4"/>
        <line x1="200" y1="62" x2="200" y2="360" stroke="${light}" stroke-width="1.2" stroke-dasharray="3 3"/>
        <path d="M172 40 L200 94 L156 104 Z" fill="${dark}" opacity="0.45" stroke="${darker}" stroke-width="2"/>
        <path d="M228 40 L200 94 L244 104 Z" fill="${dark}" opacity="0.45" stroke="${darker}" stroke-width="2"/>
        <line x1="142" y1="255" x2="178" y2="285" stroke="${darker}" stroke-width="3" stroke-linecap="round"/>
        <line x1="258" y1="255" x2="222" y2="285" stroke="${darker}" stroke-width="3" stroke-linecap="round"/>
      `;
      break;

    case "kurta-tunics":
      bodyPath = `
        <path d="M128 58 L174 42 C184 62 216 62 226 42 L272 58 L348 140 L318 310 L288 300 L272 170 L282 390 L118 390 L128 170 L112 300 L82 310 L52 140 Z" fill="url(#garmentGrad)" stroke="${darker}" stroke-width="3" stroke-linejoin="round"/>
      `;
      details = `
        <path d="M174 42 L200 72 L226 42" fill="none" stroke="${darker}" stroke-width="3"/>
        <line x1="200" y1="72" x2="200" y2="175" stroke="${darker}" stroke-width="3"/>
        <rect x="193" y="72" width="14" height="103" rx="2" fill="${light}" opacity="0.22" stroke="${darker}" stroke-width="1.5"/>
        <line x1="120" y1="376" x2="280" y2="376" stroke="${light}" stroke-width="2" opacity="0.55"/>
      `;
      break;

    case "trousers":
    case "denim":
      bodyPath = `
        <path d="M126 38 L274 38 L292 385 L224 385 L200 175 L176 385 L108 385 Z" fill="url(#garmentGrad)" stroke="${darker}" stroke-width="3" stroke-linejoin="round"/>
      `;
      details = `
        <rect x="126" y="38" width="148" height="26" fill="${dark}" opacity="0.35" stroke="${darker}" stroke-width="2"/>
        <line x1="200" y1="64" x2="200" y2="155" stroke="${darker}" stroke-width="2.5"/>
        <path d="M132 72 Q158 94 148 128" fill="none" stroke="${darker}" stroke-width="2"/>
        <path d="M268 72 Q242 94 252 128" fill="none" stroke="${darker}" stroke-width="2"/>
        <circle cx="200" cy="51" r="4" fill="${light}" stroke="${darker}" stroke-width="1.5"/>
      `;
      break;

    case "shorts":
      bodyPath = `
        <path d="M120 75 L280 75 L302 275 L218 275 L200 198 L182 275 L98 275 Z" fill="url(#garmentGrad)" stroke="${darker}" stroke-width="3" stroke-linejoin="round"/>
      `;
      details = `
        <rect x="120" y="75" width="160" height="26" fill="${dark}" opacity="0.35" stroke="${darker}" stroke-width="2"/>
        <line x1="192" y1="90" x2="188" y2="142" stroke="${light}" stroke-width="2.5" stroke-linecap="round"/>
        <line x1="208" y1="90" x2="212" y2="142" stroke="${light}" stroke-width="2.5" stroke-linecap="round"/>
      `;
      break;

    case "gym-wear":
      bodyPath = `
        <path d="M128 60 L175 44 C185 68 215 68 225 44 L272 60 L338 122 L298 168 L268 148 L266 348 L134 348 L132 148 L102 168 L62 122 Z" fill="url(#garmentGrad)" stroke="${darker}" stroke-width="3" stroke-linejoin="round"/>
      `;
      details = `
        <path d="M172 45 C182 76 218 76 228 45" fill="none" stroke="${darker}" stroke-width="5"/>
        <line x1="142" y1="150" x2="142" y2="340" stroke="${light}" stroke-width="1.5" opacity="0.35"/>
        <line x1="258" y1="150" x2="258" y2="340" stroke="${light}" stroke-width="1.5" opacity="0.35"/>
      `;
      break;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 410" fill="none">
    <defs>
      <linearGradient id="garmentGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${light}"/>
        <stop offset="50%" stop-color="${base}"/>
        <stop offset="100%" stop-color="${dark}"/>
      </linearGradient>
    </defs>
    ${bodyPath}
    ${details}
  </svg>`;
}

export function garmentSvgDataUri(category: ProductCategory, colorHex: string): string {
  const svg = buildGarmentSvg(category, colorHex);
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
