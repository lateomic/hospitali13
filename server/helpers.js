export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function clean(value, max = 500) {
  return String(value ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .trim()
    .slice(0, max);
}

export function slugify(input) {
  const slug = String(input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '-')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return slug || 'element';
}

export function sanitizeUrl(url) {
  const value = String(url || '').trim();
  if (!value) return '';
  if (value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\')) {
    return /^\/[a-zA-Z0-9/_?#=&%.-]*$/.test(value) ? value : '';
  }
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

export function label(pairs, code) {
  const found = pairs.find((item) => item[0] === code);
  return found ? found[1] : '';
}

export function nowIso() {
  return new Date().toISOString();
}

export function formatDate(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'Europe/Paris' }).format(date);
}

export function formatDateTime(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('fr-FR', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'Europe/Paris',
  }).format(date);
}

function inlineFormat(raw) {
  const re = /\[([^\]\n]{1,200})\]\((https?:\/\/[^\s)]+|\/(?!\/)[^\s)]*)\)|\*\*([^*\n]{1,200})\*\*/g;
  let html = '';
  let last = 0;
  for (const match of raw.matchAll(re)) {
    html += escapeHtml(raw.slice(last, match.index));
    if (match[3]) {
      html += `<strong>${escapeHtml(match[3])}</strong>`;
    } else {
      const href = sanitizeUrl(match[2]);
      if (!href) html += escapeHtml(match[0]);
      else {
        const external = href.startsWith('http');
        html += `<a href="${escapeHtml(href)}"${external ? ' target="_blank" rel="noopener noreferrer"' : ''}>${escapeHtml(match[1])}</a>`;
      }
    }
    last = match.index + match[0].length;
  }
  html += escapeHtml(raw.slice(last));
  return html;
}

export function richText(input) {
  const text = String(input || '').replace(/\r\n/g, '\n').trim();
  if (!text) return '';
  return text.split(/\n{2,}/).map((block) => {
    const lines = block.split('\n');
    if (lines.every((line) => line.trim().startsWith('- '))) {
      return `<ul>${lines.map((line) => `<li>${inlineFormat(line.trim().slice(2))}</li>`).join('')}</ul>`;
    }
    return `<p>${lines.map((line) => inlineFormat(line)).join('<br>')}</p>`;
  }).join('');
}

export function jsonLd(data) {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export function fieldError(errors, name) {
  return (errors || []).find((error) => error.field === name) || null;
}

export function checked(value) {
  return value === 1 || value === '1' || value === true || value === 'on';
}

export function flag(body, name) {
  const value = body?.[name];
  if (Array.isArray(value)) return value.includes('1') || value.includes('on') ? 1 : 0;
  return value === '1' || value === 'on' ? 1 : 0;
}

export function asList(value) {
  if (Array.isArray(value)) return value;
  if (value === undefined || value === null || value === '') return [];
  return [value];
}

export function parseTeams(value) {
  try {
    const parsed = JSON.parse(value || '[]');
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function displayValue(value, emptyLabel) {
  const text = String(value ?? '').trim();
  return text ? text : emptyLabel;
}

export function isNumeric(value) {
  return /^-?\d+$/.test(String(value ?? '').trim());
}

export function csvCell(value) {
  let text = String(value ?? '');
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function excerptFrom(text, max = 180) {
  const plain = String(text || '').replace(/\s+/g, ' ').trim();
  if (plain.length <= max) return plain;
  return `${plain.slice(0, max - 1).trim()}…`;
}

export function organizationLd(baseUrl, settings) {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'NGO',
    name: "HOSPITALI'13",
    alternateName: ['Hospitali13', "Hospitali'13"],
    url: `${baseUrl}/`,
    description: "Projet solidaire marseillais en développement, porté conjointement par ESPOIR JEUNE13 et TEAM N'JOY, pour un accueil digne, sécurisé et humain.",
    areaServed: { '@type': 'City', name: 'Marseille' },
    knowsLanguage: 'fr',
    member: [
      { '@type': 'Organization', name: 'ESPOIR JEUNE13' },
      { '@type': 'Organization', name: "TEAM N'JOY" },
    ],
  };
  if (settings.contact_email) data.email = settings.contact_email;
  if (settings.logo_hospitali) data.logo = `${baseUrl}/medias/${settings.logo_hospitali}`;
  return data;
}

export function breadcrumbLd(baseUrl, crumbs) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: (crumbs || []).filter((crumb) => crumb.href).map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.label,
      item: crumb.href.startsWith('http') ? crumb.href : `${baseUrl}${crumb.href}`,
    })),
  };
}
