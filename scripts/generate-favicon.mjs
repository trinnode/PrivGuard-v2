/**
 * Build the favicon from Lucide's own icon data — no hand-drawn paths.
 * Run: node scripts/generate-favicon.mjs
 */
import { writeFileSync } from "node:fs";
import { __iconData as shieldCheck } from "lucide-react/dist/esm/icons/shield-check.mjs";
import { __iconData as lockKeyhole } from "lucide-react/dist/esm/icons/lock-keyhole.mjs";

function renderNodes(data) {
  return data.node
    .map(([tag, attrs]) => {
      const attributes = Object.entries(attrs)
        .filter(([key]) => key !== "key")
        .map(([key, value]) => `${key}="${value}"`)
        .join(" ");
      return `      <${tag} ${attributes} />`;
    })
    .join("\n");
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none">
  <defs>
    <linearGradient id="pg" x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
      <stop stop-color="#08705E" />
      <stop offset="1" stop-color="#073B36" />
    </linearGradient>
  </defs>
  <rect width="24" height="24" rx="6" fill="url(#pg)" />
  <g stroke="#F4FBF7" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" transform="translate(1.6 0.6) scale(0.87)">
${renderNodes(shieldCheck)}
  </g>
  <circle cx="18.6" cy="18.6" r="5.4" fill="#F4FBF7" />
  <g stroke="#073B36" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" transform="translate(13.2 12.6) scale(0.42)">
${renderNodes(lockKeyhole)}
  </g>
</svg>
`;

writeFileSync(new URL("../public/icon.svg", import.meta.url), svg);
console.log("Wrote public/icon.svg from Lucide icon data");
