import {readFile, writeFile} from 'node:fs/promises';
import {dirname, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const awesomeRoot = resolve(process.env.AWESOME_ROOT || resolve(root, 'awesome'));
const awesomeRepo = process.env.AWESOME_REPO || 'vcc-szu/vcc-szu.github.io';
const awesomeRef = process.env.AWESOME_REF || 'main';
const {readAwesome} = await import(pathToFileURL(resolve(awesomeRoot, 'scripts/read-awesome.mjs')).href);
const {resourceLabel} = await import(pathToFileURL(resolve(awesomeRoot, 'src/data.js')).href);

const html = value => String(value ?? '').replace(/\r?\n/g, ' ').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const attr = value => String(value ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const url = value => new URL(value).href.replace(/\(/g, '%28').replace(/\)/g, '%29');
const split = value => String(value ?? '').split(';').map(item => item.trim()).filter(Boolean);
const htmlLink = (label, href) => `<a href="${attr(url(href))}">${html(label)}</a>`;
const domainOrder = ['Computer Graphics', 'Computer Vision', 'Visualization', 'Human Computer Interaction', 'Robotics', 'System & Control', 'Machine Learning'];
const previewWidth = 180;
const columnWidths = {preview: '28%', title: '41%', publication: '16%', links: '15%'};

function namedLinks(type, value) {
  const urls = split(value);
  if (!urls.length) return [];
  if (urls.length === 1) return [{type, url: urls[0]}];
  return urls.map((href, index) => ({type, url: href, label: String(index + 1)}));
}

function readmeLinks(entry) {
  const items = [
    ...namedLinks('paper', entry.paper_link),
    ...entry.links.filter(item => item.type === 'code'),
    ...entry.links.filter(item => item.type === 'dataset'),
    ...namedLinks('demo', entry.demo_link)
  ];
  if (!items.length) return '—';
  return items.map(item => {
    if (item.type === 'paper') return htmlLink(item.label ? `Paper · ${item.label}` : 'Paper', item.url);
    if (item.type === 'demo') return htmlLink(item.label ? `Demo · ${item.label}` : 'Demo', item.url);
    return htmlLink(resourceLabel(item), item.url);
  }).join('<br>');
}

function preview(entry) {
  const src = `https://raw.githubusercontent.com/${awesomeRepo}/${awesomeRef}/public/${entry.image}`.replace(/\\/g, '/');
  return `<img src="${attr(src)}" width="${previewWidth}" alt="${attr(entry.title)}">`;
}

function cell(tag, width, align, content) {
  return `<${tag} width="${width}" align="${align}">${content}</${tag}>`;
}

function awesomeTable(papers) {
  const rows = papers.map(entry => `<tr>
${cell('td', columnWidths.preview, 'center', preview(entry))}
${cell('td', columnWidths.title, 'left', html(entry.title))}
${cell('td', columnWidths.publication, 'center', html(entry.description) || '—')}
${cell('td', columnWidths.links, 'center', readmeLinks(entry))}
</tr>`);
  return `<table width="100%">
<thead>
<tr>
${cell('th', columnWidths.preview, 'center', 'Preview')}
${cell('th', columnWidths.title, 'left', 'Title')}
${cell('th', columnWidths.publication, 'center', 'Publication')}
${cell('th', columnWidths.links, 'center', 'Links')}
</tr>
</thead>
<tbody>
${rows.join('\n')}
</tbody>
</table>`;
}

process.chdir(awesomeRoot);
const entries = await readAwesome();
const domains = [...domainOrder, ...new Set(entries.map(entry => entry.domain).filter(domain => domain && !domainOrder.includes(domain)))];
const sections = domains.flatMap(domain => {
  const papers = entries.filter(entry => entry.domain === domain);
  if (!papers.length) return [];
  return [`### ${domain}\n\n${awesomeTable(papers)}`];
});

const template = await readFile(resolve(root, 'profile/README_HANDCRAFT.md'), 'utf8');
const content = template.replace(/<!--[\s\S]*?-->/g, '').trim();
if (content.split('{{AWESOME_TABLE}}').length !== 2) throw new Error('Template must contain exactly one {{AWESOME_TABLE}}');
if (/\{\{[A-Z_]+\}\}/.test(content.replace('{{AWESOME_TABLE}}', ''))) throw new Error('Unknown README placeholder');
const readme = content.replace('{{AWESOME_TABLE}}', sections.join('\n\n'));
await writeFile(resolve(root, 'profile/README.md'), `<!-- Generated from profile/README_HANDCRAFT.md. Do not edit directly. -->\n${readme}\n`);
console.log(`Profile README: ${entries.length} Awesome resources`);
