# Portfólio — João Pedro Tavares da Silva

Site que conta a evolução de Júnior a Sênior por meio de sistemas de referência.
Cada sistema tem abas de **Diagrama**, **Código** (árvore de arquivos), **Infra** (docker compose) e **Aplicação** (simulação funcional no navegador). Disponível em português, inglês e espanhol, com uma página de perguntas de entrevista no método STAR.

## Estrutura

| Pasta | O que é |
| --- | --- |
| `project/` | Fonte do portfólio (arquivos `.dc.html`, um por página/aplicação). Edite aqui. |
| `tools/dc-lite.js` | Mini-runtime que interpreta os `.dc.html` no navegador. |
| `tools/build.js` | Gera o site estático em `docs/`. |
| `docs/` | Site publicado no GitHub Pages (gerado, não edite à mão). |

## Desenvolvimento

```powershell
node tools/build.js
python -m http.server 8765 --directory docs
```

Abra http://localhost:8765. Depois de editar algo em `project/`, rode `node tools/build.js` de novo e faça commit de `docs/`.
