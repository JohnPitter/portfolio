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

for (const f of fs.readdirSync(srcDir)) {
  if (f.endsWith('.dc.html')) {
    fs.writeFileSync(path.join(out, 'src', f), fs.readFileSync(path.join(srcDir, f), 'utf8').replace(/\r\n/g, '\n'));
  }
}
fs.copyFileSync(path.join(__dirname, 'dc-lite.js'), path.join(out, 'dc-lite.js'));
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
<meta name="description" content="Portfólio de João Pedro Tavares da Silva: a evolução de Júnior a Sênior em sistemas de referência com diagrama, código-fonte, infra e aplicação.">
<title>${title}</title>
${links}
${style}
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
