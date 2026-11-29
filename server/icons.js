const ICONS = {
  dot: '<circle cx="12" cy="12" r="3"/>',
  hand: '<path d="M8 11V6.5a1.5 1.5 0 0 1 3 0V11"/><path d="M11 10V5.5a1.5 1.5 0 0 1 3 0V11"/><path d="M14 10.5V7.5a1.5 1.5 0 0 1 3 0V13c0 3.5-2.2 6-6.2 6-2.4 0-4.1-1-5.1-2.6L4.2 14a1.6 1.6 0 0 1 2.5-2l1.3 1.2"/>',
  douche: '<path d="M5 20h6"/><path d="M8 20V10"/><path d="M8 10a4 4 0 0 1 4-4h5"/><path d="M15 6v2"/><path d="M17.5 10.5v.5M15 13v.5M20 13v.5M17.5 16v.5M20 16.5v.5M15 16.5v.5"/>',
  femme: '<circle cx="12" cy="7" r="2.2"/><path d="M12 11.2c-2.6 1.2-4 3.2-4 5.3V20h8v-3.5c0-2.1-1.4-4.1-4-5.3z"/><path d="M9.2 20l-1.2 1.5M14.8 20l1.2 1.5"/>',
  homme: '<circle cx="12" cy="6.5" r="2.2"/><path d="M8 20v-4.2c0-2 1.6-3.6 4-3.6s4 1.6 4 3.6V20"/><path d="M9 21.5h6"/>',
  tshirt: '<path d="M8 7.5 4.5 9.2 6 12l2-1v8h8v-8l2 1 1.5-2.8L16 7.5a4 4 0 0 1-8 0z"/>',
  debardeur: '<path d="M9 6.5 7 8v11h10V8l-2-1.5"/><path d="M9 6.5a3 3 0 0 0 6 0"/>',
  mixtes: '<circle cx="8" cy="9" r="1.7"/><circle cx="15" cy="9" r="1.7"/><path d="M4.8 18v-2.2A2.6 2.6 0 0 1 7.4 13h1.7"/><path d="M19.2 18v-2.2A2.6 2.6 0 0 0 16.6 13h-1.7"/><path d="M9.2 18v-2.4A2.4 2.4 0 0 1 11.6 13h.8a2.4 2.4 0 0 1 2.4 2.6V18"/>',
  chaussure: '<path d="M4 15.5c2.2-.8 3.4-2.2 4.2-4.2.4-1 .9-1.3 1.8-1.3H14l5.2 2.2c.8.4 1.3 1.1 1.3 2v1.6H4v-.3z"/><path d="M4 17.5h16.5"/>',
  sousvetement: '<path d="M7 7h10l-.6 3.2a6 6 0 0 1-8.8 0L7 7z"/><path d="M8.2 10.2 6.5 18M15.8 10.2 17.5 18"/>',
  chaussettes: '<path d="M8 4h2.2v8.2l-2.4 2.6a2.4 2.4 0 0 0 3.2 3.4l2.2-1.6"/><path d="M13.2 4H15.5v7.6l2.2 2.4a2.3 2.3 0 1 1-3.2 3.3"/>',
  manteau: '<path d="M9 6.5 5 8.5 6.2 12 8 11v8h8v-8l1.8 1L19 8.5 15 6.5"/><path d="M9 6.5a3 3 0 0 0 6 0"/><path d="M12 10v9"/>',
  bonnet: '<path d="M6 15.5a6 6 0 0 1 12 0"/><path d="M5.5 15.5h13"/><path d="M8 15.5v1.8h8v-1.8"/><path d="M12 5.2v2.2"/>',
  sac: '<path d="M7 9h10l.8 9.2a2 2 0 0 1-2 2.2H8.2a2 2 0 0 1-2-2.2L7 9z"/><path d="M9 9V7.8A3 3 0 0 1 12 4.8 3 3 0 0 1 15 7.8V9"/>',
  cafe: '<path d="M6 8h9v5.2A3.8 3.8 0 0 1 11.2 17H9.5A3.5 3.5 0 0 1 6 13.5V8z"/><path d="M15 9.2h1.6a2.2 2.2 0 0 1 0 4.4H15"/><path d="M8 19.5h6"/>',
  cloche: '<path d="M5 16.5h14"/><path d="M7 16.5a5 5 0 0 1 10 0"/><path d="M12 6.2V4.5"/><path d="M4.5 16.5h15v1.2H4.5z"/>',
  pomme: '<path d="M12 7c-2.8.2-5 2.4-5 5.4 0 3.2 2.2 5.8 5 5.8s5-2.6 5-5.8C17 9.4 14.8 7.2 12 7z"/><path d="M12 7c.4-1.6 1.6-2.4 3-2.6"/><path d="M12.2 8.2c.8.6 1.8.7 2.6.2"/>',
  clipboard: '<rect x="7" y="4.5" width="10" height="15" rx="2"/><path d="M9.5 4.5h5V6a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1V4.5z"/><path d="M9.5 11h5M9.5 14h5M9.5 17h3"/>',
  coeur: '<path d="M12 18.5s-6.2-3.8-6.2-8A3.4 3.4 0 0 1 12 8.2a3.4 3.4 0 0 1 6.2 2.3c0 4.2-6.2 8-6.2 8z"/>',
  canape: '<path d="M5 13V10.8A2.3 2.3 0 0 1 7.3 8.5h9.4A2.3 2.3 0 0 1 19 10.8V13"/><path d="M4 13h16v3.2a1.5 1.5 0 0 1-1.5 1.5H5.5A1.5 1.5 0 0 1 4 16.2V13z"/><path d="M7 17.7V19.5M17 17.7V19.5"/>',
  bouclier: '<path d="M12 3.8 18.5 6v5.2c0 3.6-2.6 6.2-6.5 8-3.9-1.8-6.5-4.4-6.5-8V6L12 3.8z"/><path d="m8.8 11.2 2.2 2.2 4-4.2"/>',
  users: '<circle cx="9" cy="9" r="2"/><circle cx="16" cy="9.5" r="1.7"/><path d="M4.8 18v-1.6A3.2 3.2 0 0 1 8 13.2h2.2A3.2 3.2 0 0 1 13.4 16.4V18"/><path d="M14 14h1.2A2.8 2.8 0 0 1 18 16.8V18"/>',
  utensils: '<path d="M7 4v6"/><path d="M5.5 4v3.2a1.8 1.8 0 0 0 3 1.3V4"/><path d="M7 10v10"/><path d="M16 4v7c0 1.2.8 2 2 2V4c-1.4 0-2 .8-2 2z"/><path d="M17 13v7"/>',
  box: '<path d="M4 8.5 12 4.8l8 3.7-8 3.6-8-3.6z"/><path d="M4 8.5V16l8 3.6V12.2"/><path d="M20 8.5V16l-8 3.6"/><path d="M12 4.8v7.4"/>',
  bed: '<path d="M4 17V8"/><path d="M4 13h16v4"/><path d="M8 13V10.8A1.8 1.8 0 0 1 9.8 9H11"/><path d="M4 17h16"/><path d="M7 17v2M17 17v2"/>',
  plus: '<circle cx="12" cy="12" r="8"/><path d="M12 8.5v7M8.5 12h7"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4.2L15 14"/>',
  calendar: '<rect x="4.5" y="5.5" width="15" height="14" rx="2"/><path d="M8 4v3M16 4v3M4.5 9.5h15"/>',
  mail: '<rect x="3.5" y="6" width="17" height="12" rx="2"/><path d="m4 7 8 6 8-6"/>',
  phone: '<path d="M8 4.8h2.2l1 3-1.6 1a12 12 0 0 0 5.6 5.6l1-1.6 3 1V16a1.8 1.8 0 0 1-2 1.8A13.2 13.2 0 0 1 6.2 6.8 1.8 1.8 0 0 1 8 4.8z"/>',
  pin: '<path d="M12 21s6-5.1 6-10a6 6 0 1 0-12 0c0 4.9 6 10 6 10z"/><circle cx="12" cy="11" r="1.6"/>',
  document: '<path d="M7 3.8h7l4 4V20a1.2 1.2 0 0 1-1.2 1.2H7.2A1.2 1.2 0 0 1 6 20V5a1.2 1.2 0 0 1 1-1.2z"/><path d="M14 3.8V8h4.2"/><path d="M8.5 12.5h7M8.5 16h5"/>',
  megaphone: '<path d="M5 10.5v3l9 3.2V7.3L5 10.5z"/><path d="M14 8.2c2 .6 3.2 1.6 3.2 3.8S16 15.2 14 15.8"/><path d="M7.2 13.5v2.2A2.2 2.2 0 0 0 9.4 18"/>',
  lock: '<rect x="6" y="10.5" width="12" height="8.5" rx="2"/><path d="M8.5 10.5V8.2a3.5 3.5 0 0 1 7 0v2.3"/>',
  arrow: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
  check: '<path d="m5 12.5 4.2 4.2L19 7.5"/>',
  spark: '<path d="M12 3.5 13.4 9 19 10.5 13.4 12 12 17.5 10.6 12 5 10.5 10.6 9 12 3.5z"/>',
  home: '<path d="M4 11.5 12 5l8 6.5"/><path d="M7 10.8V19h10v-8.2"/>',
  fork: '<path d="M7 4v6"/><path d="M5.2 4v3.4A2 2 0 0 0 8.8 7.2V4"/><path d="M7 10v10"/>',
};

export function icon(name, className = 'icon') {
  const body = ICONS[name] || ICONS.dot;
  const cls = String(className || 'icon').replace(/[^a-z0-9 _-]/gi, '') || 'icon';
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
}

export const ICON_NAMES = Object.keys(ICONS);
