// ui-icons.js — ícones de interface originais, traço consistente 24x24.
// Reutilizável em qualquer site: GET /api/ui/{nome}.svg e /api/ui/icons.css
const P = {
  dashboard:'<rect x="3" y="3" width="7" height="9" rx="2"/><rect x="14" y="3" width="7" height="5" rx="2"/><rect x="14" y="12" width="7" height="9" rx="2"/><rect x="3" y="16" width="7" height="5" rx="2"/>',
  pos:'<path d="M4 7h16v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z"/><path d="M7 7V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v2M7 12h.01M11 12h.01M15 12h.01M7 16h10"/>',
  clipboard:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4a3 3 0 0 1 6 0M9 11h6M9 15h4"/>',
  truck:'<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7z"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
  vault:'<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="12" cy="12" r="4"/><path d="M12 8v2M12 14v2M8 12h2M14 12h2"/>',
  wrench:'<path d="M14.7 6.3a4 4 0 0 0-5.4 5L3 17.6V21h3.4l6.3-6.3a4 4 0 0 0 5-5.4l-2.8 2.8-2.5-.7-.7-2.5Z"/>',
  shield:'<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6Z"/><path d="m9 12 2 2 4-4"/>',
  recycle:'<path d="M7 19a4 4 0 0 1-3.5-6L6 8.7M17 5a4 4 0 0 1 3.5 6L18 15.3M8.5 5H15a4 4 0 0 1 3.5 2M15.5 19H9a4 4 0 0 1-3.5-2"/><path d="m4 9 2-3 2 3M20 15l-2 3-2-3M8 5l3-2-1 4"/>',
  box:'<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9Z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/>',
  toolbox:'<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M9 8V6a3 3 0 0 1 6 0v2M3 13h18M10 13v2h4v-2"/>',
  tags:'<path d="M3 3h8l10 10-8 8L3 11Z"/><circle cx="8" cy="8" r="1.6"/><path d="m14 6 7 7-5 5"/>',
  phone:'<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M10.5 5h3M11 18.5h2"/>',
  users:'<circle cx="9" cy="8" r="3.5"/><path d="M3.5 20c.6-3.2 2.7-5 5.5-5s4.9 1.8 5.5 5M16 5.2a3.5 3.5 0 0 1 0 6.1M17.5 15.3c1.7.7 2.7 2.2 3 4.7"/>',
  factory:'<path d="M3 21V10l6 4v-4l6 4V5h4v16Z"/><path d="M7 17h.01M11 17h.01M15 17h.01"/>',
  boxes:'<path d="M3 8l4-2 4 2v5l-4 2-4-2Z"/><path d="M13 8l4-2 4 2v5l-4 2-4-2ZM7 15l5 2.5L17 15v4l-5 2.5L7 19Z"/>',
  transfer:'<path d="M4 7h13M13 3l4 4-4 4M20 17H7M11 13l-4 4 4 4"/>',
  cart:'<circle cx="9" cy="20" r="1.6"/><circle cx="18" cy="20" r="1.6"/><path d="M3 3h2l2.5 12h10L20 7H6"/>',
  invoice:'<path d="M6 3h9l4 4v14H6Z"/><path d="M15 3v4h4M9 12h6M9 16h6"/>',
  handMoney:'<path d="M3 14c4 0 6-1 8-3l2-2a2 2 0 0 1 3 3l-2 2h5a2 2 0 0 1 0 4H9l-6-2Z"/><circle cx="17" cy="6" r="3"/><path d="M17 4.5v3M15.8 5.5h2.4"/>',
  scale:'<path d="M12 3v18M6 21h12M12 6H5m7 0h7"/><path d="m5 6-3 6a4 4 0 0 0 6 0ZM19 6l-3 6a4 4 0 0 0 6 0Z"/>',
  drive:'<ellipse cx="12" cy="5.5" rx="8" ry="3"/><path d="M4 5.5v13c0 1.7 3.6 3 8 3s8-1.3 8-3v-13M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  plug:'<path d="M9 2v6M15 2v6M6 8h12v3a6 6 0 0 1-12 0Z"/><path d="M12 17v5"/>',
  database:'<ellipse cx="12" cy="5.5" rx="8" ry="3"/><path d="M4 5.5v13c0 1.7 3.6 3 8 3s8-1.3 8-3v-13M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  store:'<path d="M4 10v10h16V10M3 6l1.5-3h15L21 6c0 2-1.5 3.5-3.5 3.5S14 8 14 6c0 2-1.5 3.5-3.5 3.5S7 8 7 6c0 2-1.5 3.5-3.5 3.5S3 8 3 6Z"/><path d="M9 20v-6h6v6"/>',
  percent:'<path d="M19 5 5 19"/><circle cx="7" cy="7" r="3"/><circle cx="17" cy="17" r="3"/>',
  userShield:'<circle cx="10" cy="8" r="3.5"/><path d="M4 20c.6-3.2 3-5 6-5 1 0 2 .2 2.8.6"/><path d="m16 13 4 1.5v3c0 2.3-1.6 3.8-4 4.5-2.4-.7-4-2.2-4-4.5v-3Z"/>',
  history:'<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
  chart:'<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
  crown:'<path d="m3 8 4.5 4L12 5l4.5 7L21 8l-1.5 10h-15Z"/><path d="M5 21h14"/>',
  gear:'<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1"/>',
  logout:'<path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 8l4 4-4 4M19 12H9"/>',
  book:'<path d="M5 3h13a2 2 0 0 1 2 2v16H7a2 2 0 0 1-2-2Z"/><path d="M5 17a2 2 0 0 1 2-2h13M9 7h7"/>',
  headset:'<path d="M4 13a8 8 0 0 1 16 0"/><rect x="3" y="13" width="4" height="7" rx="2"/><rect x="17" y="13" width="4" height="7" rx="2"/><path d="M19 20a3 3 0 0 1-3 2h-2"/>',
  collapse:'<path d="m11 6-6 6 6 6M19 6l-6 6 6 6"/>',
  menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.5 4.5l1.4 1.4M18.1 18.1l1.4 1.4M19.5 4.5l-1.4 1.4M5.9 18.1l-1.4 1.4"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M8 3v4M16 3v4M3 10h18M8 15h.01M12 15h.01M16 15h.01"/>',
  dollar:'<circle cx="12" cy="12" r="9"/><path d="M12 6v12M15.5 8.5c-.7-1-2-1.4-3.5-1.4-1.9 0-3.2 1-3.2 2.4 0 3.4 7 1.8 7 4.7 0 1.5-1.5 2.5-3.8 2.5-1.6 0-3-.6-3.8-1.7"/>',
  sack:'<path d="M9 3h6M10 3c0 3-5 5-5 10a7 7 0 0 0 14 0c0-5-5-7-5-10"/><path d="M12 9v8M14.5 10.8c-.5-.7-1.4-1-2.5-1-1.3 0-2.2.7-2.2 1.7 0 2.4 4.9 1.3 4.9 3.3 0 1-1 1.8-2.7 1.8-1.1 0-2.1-.4-2.7-1.2"/>',
  checkCircle:'<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.5 2.5L16 9.5"/>',
  alert:'<path d="M12 3 2.8 20h18.4Z"/><path d="M12 9v5M12 17.5h.01"/>',
  expand:'<path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  userTie:'<circle cx="12" cy="7" r="3.5"/><path d="M5 21c.7-3.7 3.4-5.5 7-5.5s6.3 1.8 7 5.5M12 11l-1.2 2L12 17l1.2-4Z"/>',
  external:'<path d="M14 4h6v6M20 4 11 13"/><path d="M19 13v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  arrowRight:'<path d="M4 12h16M14 6l6 6-6 6"/>',
  arrowUp:'<path d="M12 20V4M6 10l6-6 6 6"/>',
  arrowDown:'<path d="M12 4v16M6 14l6 6 6-6"/>',
  receipt:'<path d="M6 3h12v18l-2-1.5L14 21l-2-1.5L10 21l-2-1.5L6 21Z"/><path d="M9 8h6M9 12h6"/>',
  bell:'<path d="M18 16H6c1.2-1.7 2-3.4 2-6a4 4 0 0 1 8 0c0 2.6.8 4.3 2 6Z"/><path d="M10 19a2.2 2.2 0 0 0 4 0"/>',
  building:'<rect x="5" y="3" width="14" height="18" rx="1.5"/><path d="M9 7h.01M15 7h.01M9 11h.01M15 11h.01M10 21v-4h4v4"/>',
  graduation:'<path d="m2 9 10-5 10 5-10 5Z"/><path d="M6 11.5V16c0 1.7 2.7 3 6 3s6-1.3 6-3v-4.5M22 9v6"/>',
  x:'<path d="m6 6 12 12M18 6 6 18"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  sliders:'<path d="M5 6h9M18 6h1M5 12h3M12 12h7M5 18h11M20 18h-1"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  folder:'<path d="M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
  folderPlus:'<path d="M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path d="M12 11v6M9 14h6"/>',
  folderTree:'<path d="M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path d="M7 14h4M7 17h7"/>',
  image:'<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="9" r="2"/><path d="m4 18 5-5 3 3 3-3 5 5"/>',
  images:'<rect x="7" y="7" width="14" height="14" rx="2.5"/><path d="M17 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h2"/><circle cx="12" cy="12" r="1.8"/><path d="m8 20 4-4 2.5 2.5L17 16l4 4"/>',
  upload:'<path d="M12 16V4M6.5 9.5 12 4l5.5 5.5"/><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
  trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  grid:'<rect x="3" y="3" width="7" height="7" rx="1.8"/><rect x="14" y="3" width="7" height="7" rx="1.8"/><rect x="3" y="14" width="7" height="7" rx="1.8"/><rect x="14" y="14" width="7" height="7" rx="1.8"/>',
  list:'<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
  download:'<path d="M12 4v12M6.5 10.5 12 16l5.5-5.5"/><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
  refresh:'<path d="M20 12a8 8 0 1 1-2.3-5.6L20 8"/><path d="M20 3v5h-5"/>',
  palette:'<circle cx="12" cy="12" r="9"/><circle cx="8.5" cy="10" r="1"/><circle cx="12" cy="7.5" r="1"/><circle cx="15.5" cy="10" r="1"/><path d="M12 21c-1 0-1.5-.8-1.5-1.6 0-1.4 1.2-1.9 2.7-1.9H17a4 4 0 0 0 4-4"/>',
  layers:'<path d="m12 3 9 5-9 5-9-5Z"/><path d="m3 13 9 5 9-5"/>',
  fileZip:'<path d="M6 3h9l4 4v14H6Z"/><path d="M15 3v4h4M12 7v2M12 11v2M12 15v2"/>',
  checkDouble:'<path d="m3 13 4 4L15 9M11 17l1.5 1.5L21 10"/>',
  home:'<path d="m3 11 9-8 9 8"/><path d="M5.5 9.5V21h13V9.5M9.5 21v-6h5v6"/>',
  lineChart:'<path d="M4 4v16h16"/><path d="m7 15 4-5 3 3 5-7"/>',
  pie:'<path d="M12 3a9 9 0 1 0 9 9h-9Z"/><path d="M15 2.5A9 9 0 0 1 21.5 9H15Z"/>'
};
export const UI_ICONS = Object.freeze(P);
export const FA_UI_MAP = Object.freeze({
  'fa-chart-pie':'dashboard','fa-cash-register':'pos','fa-clipboard-list':'clipboard','fa-truck-fast':'truck','fa-vault':'vault',
  'fa-screwdriver-wrench':'wrench','fa-shield-halved':'shield','fa-recycle':'recycle','fa-box':'box','fa-toolbox':'toolbox',
  'fa-tags':'tags','fa-mobile-screen-button':'phone','fa-users':'users','fa-industry':'factory','fa-boxes-stacked':'boxes',
  'fa-arrow-right-arrow-left':'transfer','fa-cart-shopping':'cart','fa-file-invoice-dollar':'invoice','fa-file-invoice':'invoice',
  'fa-hand-holding-dollar':'handMoney','fa-scale-balanced':'scale','fa-hard-drive':'drive','fa-plug':'plug','fa-database':'database',
  'fa-store':'store','fa-percent':'percent','fa-user-shield':'userShield','fa-clock-rotate-left':'history','fa-chart-bar':'chart',
  'fa-chart-line':'lineChart','fa-crown':'crown','fa-gear':'gear','fa-right-from-bracket':'logout','fa-book-bookmark':'book',
  'fa-headset':'headset','fa-angles-left':'collapse','fa-bars':'menu','fa-search':'search','fa-magnifying-glass':'search','fa-sun':'sun',
  'fa-calendar-day':'calendar','fa-dollar-sign':'dollar','fa-sack-dollar':'sack','fa-check-circle':'checkCircle','fa-circle-check':'checkCircle',
  'fa-exclamation-triangle':'alert','fa-triangle-exclamation':'alert','fa-expand':'expand','fa-plus':'plus','fa-user-tie':'userTie',
  'fa-arrow-up-right-from-square':'external','fa-arrow-right':'arrowRight','fa-arrow-up':'arrowUp','fa-arrow-down':'arrowDown',
  'fa-receipt':'receipt','fa-bell':'bell','fa-building':'building','fa-graduation-cap':'graduation','fa-times':'x','fa-xmark':'x',
  'fa-clock':'clock','fa-sliders':'sliders','fa-folder':'folder','fa-folder-plus':'folderPlus','fa-folder-tree':'folderTree',
  'fa-image':'image','fa-images':'images','fa-cloud-arrow-up':'upload','fa-upload':'upload','fa-trash-can':'trash','fa-trash':'trash',
  'fa-circle-info':'info','fa-grip':'grid','fa-list':'list','fa-download':'download','fa-arrows-rotate':'refresh','fa-palette':'palette',
  'fa-layer-group':'layers','fa-file-zipper':'fileZip','fa-check-double':'checkDouble','fa-home':'home','fa-house':'home',
  'fa-box-open':'box','fa-pie-chart':'pie'
});
export function uiIconSvg(name, color = '#000') {
  const body = P[name];
  if (!body) return null;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="${name}">${body}</svg>`;
}
export function uiIconsCss(origin) {
  // Data URI de propósito: uma única requisição/cache para todos os ícones,
  // sem estourar cota antiabuso com dezenas de SVG por tela.
  const rules = Object.entries(FA_UI_MAP).map(([fa, name]) =>
    `.fas.${fa},.far.${fa}{--oz-ui-icon:url("data:image/svg+xml,${encodeURIComponent(uiIconSvg(name))}")}`).join('\n');
  const mapped = Object.keys(FA_UI_MAP).flatMap(fa => [`.fas.${fa}`, `.far.${fa}`]);
  return `/* Icons Pro UI: traço moderno, cor herdada do tema; fallback = fonte original se CSS não carregar */
${rules}
${mapped.map(s => s + '::before').join(',')}{content:""!important;display:block;width:1.18em;height:1.18em;flex:none;margin:auto;background:currentColor;-webkit-mask-image:var(--oz-ui-icon);mask-image:var(--oz-ui-icon);-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;-webkit-mask-position:center;mask-position:center;-webkit-mask-size:contain;mask-size:contain}
${mapped.join(',')}{display:inline-flex;align-items:center;justify-content:center;width:1.18em;height:1.18em;min-width:1.18em;line-height:1;vertical-align:-.2em;flex:none;box-sizing:border-box}
`;
}
