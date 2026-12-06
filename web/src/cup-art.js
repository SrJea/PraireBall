// Trofeo vectorial estático: metal, asas y emblema de cada colección.
let serial=0;
export function cupArt(def) {
  const id=`cup-metal-${++serial}`;
  return `<svg class="collab-cup-art" viewBox="0 0 240 180" aria-hidden="true"><defs>
    <linearGradient id="${id}"><stop stop-color="#353b49"/><stop offset=".26" stop-color="${def.accent}"/><stop offset=".48" stop-color="#fff9e9"/><stop offset=".64" stop-color="${def.accent}"/><stop offset="1" stop-color="#333945"/></linearGradient>
  </defs><ellipse cx="120" cy="163" rx="68" ry="9" fill="#000" opacity=".3"/>
  <g fill="none" stroke="url(#${id})" stroke-width="9"><path d="M80 47H52v24q0 34 47 34M160 47h28v24q0 34-47 34"/></g>
  <path d="M76 30h88l-9 58q-5 25-28 31v20h24v13H89v-13h24v-20Q90 113 85 88Z" fill="url(#${id})"/>
  <path d="M80 34h80M93 48l6 40" stroke="#fff" stroke-opacity=".6" stroke-width="2" fill="none"/>
  <circle cx="120" cy="72" r="21" fill="#111722" stroke="${def.accent}" stroke-width="2"/>
  <text x="120" y="78" text-anchor="middle" fill="${def.accent}" font-family="Arial,sans-serif" font-size="17" font-weight="800">${def.emblem}</text>
  <path d="M82 153h76l7 10H75Z" fill="#1c2431" stroke="${def.accent}" stroke-opacity=".5"/></svg>`;
}
