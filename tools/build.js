// Gera o site estático em docs/ a partir dos .dc.html de project/.
// Uso: node tools/build.js
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const srcDir = path.join(root, 'project');
const out = path.join(root, 'docs');

const pages = { Main: 'index', Junior: 'Junior', Pleno: 'Pleno', Senior: 'Senior', Entrevista: 'Entrevista' };

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'src'), { recursive: true });

// Seletor de tema (claro / escuro / sistema), inserido antes do seletor de idioma.
const ICON = (d) => `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const themeGroup = `<div role="group" aria-label="{{t.themeLabel}}" class="jp-theme" style="margin-left: 8px">
<button type="button" class="jp-theme-btn" data-theme-set="light" aria-label="{{t.themeLight}}" title="{{t.themeLight}}">${ICON('<circle cx="12" cy="12" r="4"></circle><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6"></path>')}</button>
<button type="button" class="jp-theme-btn" data-theme-set="dark" aria-label="{{t.themeDark}}" title="{{t.themeDark}}">${ICON('<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"></path>')}</button>
<button type="button" class="jp-theme-btn" data-theme-set="system" aria-label="{{t.themeSystem}}" title="{{t.themeSystem}}">${ICON('<rect x="3" y="4.5" width="18" height="12" rx="2"></rect><path d="M8.5 20h7M12 16.5V20"></path>')}</button>
</div>
`;
const themeText = [
  "themeLabel: 'Tema', themeLight: 'Tema claro', themeDark: 'Tema escuro', themeSystem: 'Usar o tema do sistema',",
  "themeLabel: 'Theme', themeLight: 'Light theme', themeDark: 'Dark theme', themeSystem: 'Use system theme',",
  "themeLabel: 'Tema', themeLight: 'Tema claro', themeDark: 'Tema oscuro', themeSystem: 'Usar el tema del sistema',",
];
function withTheme(text) {
  const marker = '<div role="group" aria-label="{{t.langLabel}}"';
  if (!text.includes(marker)) return text;
  text = text.replace(marker, () => themeGroup + marker);
  let i = 0;
  return text.replace(/(langLabel: '[^']*',)/g, (m) => m + '\n        ' + (themeText[i++] || themeText[0]));
}

for (const f of fs.readdirSync(srcDir)) {
  if (f.endsWith('.dc.html')) {
    let text = fs.readFileSync(path.join(srcDir, f), 'utf8').replace(/\r\n/g, '\n');
    text = withTheme(text);
    fs.writeFileSync(path.join(out, 'src', f), text);
  }
}
fs.copyFileSync(path.join(__dirname, 'dc-lite.js'), path.join(out, 'dc-lite.js'));
fs.copyFileSync(path.join(__dirname, 'favicon.svg'), path.join(out, 'favicon.svg'));
fs.writeFileSync(path.join(out, '.nojekyll'), '');

for (const [name, file] of Object.entries(pages)) {
  const text = fs.readFileSync(path.join(srcDir, name + '.dc.html'), 'utf8');
  const title = (/<title>([^<]*)<\/title>/.exec(text) || [, 'Portfólio'])[1];
  const lang = (/<html lang="([^"]+)"/.exec(text) || [, 'pt-BR'])[1];
  const helmet = (/<helmet>([\s\S]*?)<\/helmet>/.exec(text) || [, ''])[1];
  const links = (helmet.match(/<link[^>]*>/g) || []).join('\n');
  const style = (helmet.match(/<style>[\s\S]*?<\/style>/g) || []).join('\n');
  const html = `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" type="image/svg+xml" href="favicon.svg">
<meta name="description" content="Portfólio de João Pedro Tavares da Silva: a evolução de Júnior a Sênior em sistemas de referência com diagrama, código-fonte, infra e aplicação.">
<title>${title}</title>
<script>(function(){var p='light';try{p=localStorage.getItem('jp-portfolio-theme')||'light'}catch(e){}var d=p==='dark'||(p==='system'&&window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.style.background=d?'#0B0F14':'#F6F8FA'})()</script>
${links}
</head>
<body>
<div id="root"></div>
<noscript>Este portfólio precisa de JavaScript.</noscript>
<script src="dc-lite.js"></script>
<script>DCLite.mount('${name}', '#root');</script>
</body>
</html>
`;
  fs.writeFileSync(path.join(out, file + '.html'), html);
}
console.log('site gerado em', out);
