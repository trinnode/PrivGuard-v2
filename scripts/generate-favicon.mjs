/**
 * Build the favicon from Lucide's own shield-check icon data — no hand-drawn
 * paths. The tile and corner pixel follow the Dark Tech brand mark.
 * Run: node scripts/generate-favicon.mjs
 */
import { writeFileSync } from "node:fs";
import { __iconData as shieldCheck } from "lucide-react/dist/esm/icons/shield-check.mjs";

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
  <rect width="24" height="24" fill="#000000" />
  <rect x="0.5" y="0.5" width="23" height="23" fill="none" stroke="#ffffff" stroke-opacity="0.145" />
  <g stroke="#ffffff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" transform="translate(1.4 0.8) scale(0.88)">
${renderNodes(shieldCheck)}
  </g>
  <rect x="17" y="17" width="6" height="6" fill="#52a8ff" />
</svg>
`;

writeFileSync(new URL("../public/icon.svg", import.meta.url), svg);
console.log("Wrote public/icon.svg from Lucide icon data");
