// Estuches SVG originales; sin imágenes externas ni trabajo de dibujo por frame.
let serial=0;
const PALETTES={bronze:['#f4c38a','#bf7846','#653e2c'],silver:['#f4f6fc','#aab9cc','#495466'],gold:['#fff1ae','#d9ad47','#785322']};
export function crateArt(type) {
  const [light,mid,dark]=PALETTES[type],id=`chest-${++serial}`;
  const wrap=document.createElement('span');wrap.className='crate-art';
  wrap.innerHTML=`<svg viewBox="0 0 300 190" aria-hidden="true"><defs><linearGradient id="${id}-metal" x2=".8" y2="1"><stop stop-color="${light}"/><stop offset=".3" stop-color="${mid}"/><stop offset=".55" stop-color="${light}"/><stop offset="1" stop-color="${dark}"/></linearGradient><linearGradient id="${id}-body" x2="0" y2="1"><stop stop-color="#354053"/><stop offset="1" stop-color="#111821"/></linearGradient></defs>
  <ellipse cx="150" cy="167" rx="115" ry="13" fill="#000" opacity=".3"/>
  <g class="chest-body"><path d="M37 80l163-20 62 29v58l-164 23-61-32Z" fill="url(#${id}-body)" stroke="${dark}" stroke-width="2"/><path d="M98 109l164-20v58L98 170Z" fill="#16202e"/><path d="M48 91v42l43 24v-43M108 119v39l143-20v-38" fill="none" stroke="${mid}" stroke-width="3"/>
  <path d="M150 103v53M212 95v52" stroke="url(#${id}-metal)" stroke-width="13"/><path d="M99 164l157-22" stroke="${light}" opacity=".5"/><rect x="170" y="112" width="25" height="24" rx="5" fill="url(#${id}-metal)"/><circle cx="182.5" cy="122" r="3" fill="#17202c"/><path d="M182 123v6" stroke="#17202c" stroke-width="2"/></g>
  <g class="chest-lid"><path d="M37 76l163-23 62 29v16l-164 23-61-31Z" fill="url(#${id}-metal)" stroke="${dark}"/><path d="M41 74l157-22 60 29-161 23Z" fill="url(#${id}-body)" stroke="${light}" stroke-width="2"/><path d="M73 76l124-17 28 14-124 18Z" fill="${dark}" stroke="${mid}"/><path d="M83 76l111-15 19 10-111 16Z" fill="#192130"/>
  <path d="M121 64l60 29M183 55l60 29" stroke="url(#${id}-metal)" stroke-width="12"/><path d="M43 77l54 27 161-22" fill="none" stroke="${light}" stroke-opacity=".6" stroke-width="2"/></g>
  </svg>`;return wrap;
}
