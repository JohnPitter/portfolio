/*
 * dc-lite — runtime mínimo para servir os arquivos .dc.html do portfólio como site estático.
 * Suporta o subconjunto usado nas páginas: {{holes}}, <sc-for>, <sc-if>, <dc-import>,
 * eventos onClick/onChange, state/setState e <helmet>. Sem dependências.
 */
(function () {
  'use strict';

  var SCRIPT = document.currentScript;
  var BASE = SCRIPT && SCRIPT.src ? new URL('.', SCRIPT.src).href : location.href;
  var defs = {};      // name -> definição já carregada
  var loading = {};   // name -> Promise
  var seenHead = {};

  /* ---------- DCLogic ---------- */
  function DCLogic(props) {
    this.props = props || {};
    this.state = {};
  }
  DCLogic.prototype.setState = function (p, cb) {
    (this.__q = this.__q || []).push(p);
    if (cb) (this.__cb = this.__cb || []).push(cb);
    this.__schedule();
  };
  DCLogic.prototype.forceUpdate = function (cb) {
    if (cb) (this.__cb = this.__cb || []).push(cb);
    this.__schedule();
  };
  DCLogic.prototype.__schedule = function () {
    var self = this;
    if (self.__pending) return;
    self.__pending = true;
    Promise.resolve().then(function () {
      self.__pending = false;
      var s = self.state || {};
      var q = self.__q || [];
      self.__q = [];
      for (var i = 0; i < q.length; i++) {
        var n = typeof q[i] === 'function' ? q[i](s, self.props) : q[i];
        if (n) s = Object.assign({}, s, n);
      }
      self.state = s;
      if (self.__inst) self.__inst.render();
      var cbs = self.__cb || [];
      self.__cb = [];
      cbs.forEach(function (f) { f.call(self); });
      if (self.componentDidUpdate) self.componentDidUpdate();
    });
  };

  /* ---------- utilidades ---------- */
  function lookup(expr, scope) {
    expr = expr.trim();
    if (expr === 'true') return true;
    if (expr === 'false') return false;
    if (expr === 'null') return null;
    if (expr === 'undefined') return undefined;
    if (/^-?\d+(\.\d+)?$/.test(expr)) return Number(expr);
    var q = /^(['"])(.*)\1$/.exec(expr);
    if (q) return q[2];
    var cur = scope, parts = expr.split('.');
    for (var i = 0; i < parts.length; i++) {
      if (cur == null) return undefined;
      cur = cur[parts[i]];
    }
    return cur;
  }
  var HOLE = /\{\{\s*([^{}]+?)\s*\}\}/g;
  var WHOLE = /^\s*\{\{\s*([^{}]+?)\s*\}\}\s*$/;

  function interp(text, scope) {
    return text.replace(HOLE, function (_, e) {
      var v = lookup(e, scope);
      return v == null || v === false ? '' : String(v);
    });
  }
  function camel(s) { return s.replace(/-([a-z])/g, function (_, c) { return c.toUpperCase(); }); }
  function kebab(s) { return s.replace(/[A-Z]/g, function (c) { return '-' + c.toLowerCase(); }); }
  function styleObj(o) {
    return Object.keys(o).map(function (k) { return kebab(k) + ':' + o[k]; }).join(';');
  }
  function fixHref(v) {
    return v.replace(/(^|\/)Main\.dc\.html/, '$1index.html').replace(/\.dc\.html/, '.html');
  }

  /* ---------- tema ---------- */
  // Os fontes foram desenhados no tema escuro; no tema claro as cores neutras
  // (e os acentos, que precisam de contraste) são trocadas na hora de renderizar.
  var LIGHT = {
    '0B0F14': 'F6F8FA', '121922': 'FFFFFF', '1A2330': 'EEF2F6', '222C38': 'D8DFE6',
    '2A3441': 'CED6DE', '3A4553': 'BFC8D2', '070A0E': 'F1F4F7', '0E141B': 'EEF2F6',
    '1C2530': 'E1E7ED', 'E6EDF3': '1B2430', 'C9D3DD': '374151', 'B5C0CB': '4A5666',
    '9AA7B4': '556170', '8A97A6': '607080', '7D8896': '667384', '5B6B7F': '8794A3',
    '4A5868': '9AA6B4',
    '2DD4BF': '0F766E', '5EEAD4': '0F766E', '0F2A2A': 'CCFBF1',
    'FBBF24': 'B45309', 'FCD34D': 'B45309', '2E2610': 'FEF3C7',
    'A78BFA': '6D28D9', 'C4B5FD': '6D28D9', '211A3A': 'EDE9FE',
    'F472B6': 'BE185D'
  };
  var HEXRE = /#([0-9a-fA-F]{6})([0-9a-fA-F]{2})?(?![0-9a-fA-F])/g;
  var THEME_KEY = 'jp-portfolio-theme';
  var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function themePref() {
    var v = null;
    try { v = localStorage.getItem(THEME_KEY); } catch (e) {}
    return v === 'dark' || v === 'system' ? v : 'light';
  }
  function themeEff() {
    var p = themePref();
    return p === 'system' ? (mq && mq.matches ? 'dark' : 'light') : p;
  }
  function tint(str) {
    if (themeEff() !== 'light' || !str || str.indexOf('#') < 0) return str;
    return str.replace(HEXRE, function (m, h, a) {
      var r = LIGHT[h.toUpperCase()];
      return r ? '#' + r + (a || '') : m;
    });
  }
  var heads = [];   // <style> do helmet: { el, orig }
  function applyHeads() {
    heads.forEach(function (h) {
      var t = tint(h.orig);
      if (themeEff() === 'light') t = t.replace(/color:\s*#FFFFFF/gi, 'color:#0B0F14');
      h.el.textContent = t;
    });
  }
  var THEME_CSS =
    ':root{color-scheme:light}html[data-theme=dark]{color-scheme:dark}' +
    '.jp-theme{display:flex;gap:4px;align-items:center}' +
    '.jp-theme-btn{width:44px;height:44px;display:flex;align-items:center;justify-content:center;padding:0;border-radius:10px;cursor:pointer;' +
    'border:1px solid var(--jp-bd);background:transparent;color:var(--jp-fg)}' +
    '.jp-theme-btn:hover{background:var(--jp-hv)}' +
    'html[data-theme-pref=light] .jp-theme-btn[data-theme-set=light],html[data-theme-pref=dark] .jp-theme-btn[data-theme-set=dark],html[data-theme-pref=system] .jp-theme-btn[data-theme-set=system]{background:var(--jp-on);border-color:var(--jp-fg)}' +
    'html[data-theme=light]{--jp-bd:#CED6DE;--jp-fg:#1B2430;--jp-on:#E1E7ED;--jp-hv:#EEF2F6}' +
    'html[data-theme=dark]{--jp-bd:#2A3441;--jp-fg:#E6EDF3;--jp-on:#222C38;--jp-hv:#1A2330}';
  // Animações: entrada ao rolar, fade ao inserir conteúdo novo, transições e fluxo nas setas tracejadas.
  var ANIM_CSS =
    '@media (prefers-reduced-motion:no-preference){' +
    '@keyframes jp-rise{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}' +
    '@keyframes jp-fade{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}' +
    '@keyframes jp-dash{to{stroke-dashoffset:-14}}' +
    '@keyframes jp-pulse{0%,100%{opacity:1}50%{opacity:.35}}' +
    'html{scroll-behavior:smooth}' +
    'body{transition:background-color .35s ease,color .35s ease}' +
    'a,button{transition:background-color .2s ease,border-color .2s ease,color .2s ease,box-shadow .2s ease,transform .18s ease}' +
    'button:not(:disabled):active{transform:scale(.96)}' +
    'main a[href$=".html"]:hover,section a[href$=".html"]:hover{transform:translateY(-3px);box-shadow:0 8px 22px rgba(0,0,0,.14)}' +
    'h1{animation:jp-rise .7s cubic-bezier(.2,.7,.2,1) both}' +
    'header p,header>div{animation:jp-rise .7s cubic-bezier(.2,.7,.2,1) .12s both}' +
    '.jp-in{animation:jp-fade .38s ease both}' +
    'svg[role=img]:not([viewBox^="0 0 200"]) path[stroke-dasharray]{animation:jp-dash 1s linear infinite}' +
    '@supports (animation-timeline:view()){' +
    'article,section>div,h2{animation:jp-rise linear both;animation-timeline:view();animation-range:entry 0% entry 55%}}' +
    '}';
  var animReady = false;
  function startAnim() {
    var st = document.createElement('style');
    st.textContent = ANIM_CSS;
    document.head.appendChild(st);
    if (!window.MutationObserver || !(window.matchMedia && matchMedia('(prefers-reduced-motion:no-preference)').matches)) return;
    setTimeout(function () { animReady = true; }, 900);
    new MutationObserver(function (list) {
      if (!animReady) return;
      list.forEach(function (m) {
        m.addedNodes.forEach(function (n) {
          if (n.nodeType !== 1 || !n.classList || n.namespaceURI !== 'http://www.w3.org/1999/xhtml') return;
          if (/^(TEMPLATE|STYLE|SCRIPT|LINK|OPTION|TR|TD|TH|TBODY|THEAD)$/.test(n.tagName)) return;
          n.classList.add('jp-in');
          n.addEventListener('animationend', function () { n.classList.remove('jp-in'); }, { once: true });
        });
      });
    }).observe(document.body, { childList: true, subtree: true });
  }
  function syncTheme() {
    var h = document.documentElement;
    h.setAttribute('data-theme', themeEff());
    h.setAttribute('data-theme-pref', themePref());
    applyHeads();
  }
  function setTheme(p) {
    try { localStorage.setItem(THEME_KEY, p); } catch (e) {}
    syncTheme();
    Object.keys(insts).forEach(function (k) { insts[k].render(); });
  }
  var insts = {}, instSeq = 0;

  /* ---------- carregamento ---------- */
  function addHead(html) {
    var t = document.createElement('template');
    t.innerHTML = html;
    Array.prototype.slice.call(t.content.childNodes).forEach(function (n) {
      if (n.nodeType !== 1) return;
      var key = n.tagName + '|' + (n.getAttribute('href') || n.textContent);
      if (seenHead[key]) return;
      seenHead[key] = true;
      document.head.appendChild(n);
      if (n.tagName === 'STYLE') heads.push({ el: n, orig: n.textContent });
      if (n.tagName === 'STYLE') applyHeads();
    });
  }

  function parse(name, text) {
    var xs = text.indexOf('<x-dc>'), xe = text.indexOf('</x-dc>');
    var markup = text.slice(xs + 6, xe);
    var hm = /<helmet>([\s\S]*?)<\/helmet>/.exec(markup);
    if (hm) { addHead(hm[1]); markup = markup.replace(hm[0], ''); }
    var imports = [], re = /<dc-import\s+name="([^"]+)"/g, m;
    while ((m = re.exec(markup))) imports.push(m[1]);
    markup = markup
      .replace(/<sc-for\b/g, '<template data-sc="for"').replace(/<\/sc-for>/g, '</template>')
      .replace(/<sc-if\b/g, '<template data-sc="if"').replace(/<\/sc-if>/g, '</template>')
      .replace(/<dc-import\b([^>]*)>\s*<\/dc-import>/g, '<template data-sc="import"$1></template>');
    var body = new DOMParser().parseFromString('<!doctype html><html><body>' + markup + '</body></html>', 'text/html').body;
    var sm = /<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/.exec(text);
    if (!sm) throw new Error('dc-lite: sem script em ' + name);
    var Component = new Function('DCLogic', sm[1] + '\n;return Component;')(DCLogic);
    return { name: name, tpl: body.childNodes, Component: Component, imports: imports };
  }

  function load(name) {
    if (loading[name]) return loading[name];
    loading[name] = fetch(BASE + 'src/' + name + '.dc.html')
      .then(function (r) { if (!r.ok) throw new Error(name + ' ' + r.status); return r.text(); })
      .then(function (text) {
        var d = parse(name, text);
        defs[name] = d;
        return Promise.all(d.imports.map(load)).then(function () { return d; });
      });
    return loading[name];
  }

  /* ---------- renderização ---------- */
  var EV_TEXT = { INPUT: 1, TEXTAREA: 1 };

  function evName(attr, el) {
    var n = attr.slice(2);
    if (n === 'change') {
      var t = (el.getAttribute('type') || 'text').toLowerCase();
      if (EV_TEXT[el.tagName.toUpperCase()] && t !== 'checkbox' && t !== 'radio' && t !== 'file') return 'input';
    }
    return n;
  }

  function buildEl(node, scope) {
    var el = node.namespaceURI && node.namespaceURI !== 'http://www.w3.org/1999/xhtml'
      ? document.createElementNS(node.namespaceURI, node.localName)
      : document.createElement(node.localName);
    var on = null, props = null;
    Array.prototype.forEach.call(node.attributes, function (a) {
      var name = a.name, v = a.value, val, m = WHOLE.exec(v);
      if (m) {
        val = lookup(m[1], scope);
        if (name.indexOf('on') === 0 && typeof val === 'function') {
          (on = on || {})[evName(name, node)] = val;
          return;
        }
      } else if (v.indexOf('{{') >= 0) {
        val = interp(v, scope);
      } else {
        val = v;
      }
      if (name === 'value' || name === 'checked' || name === 'selected') {
        (props = props || {})[name] = val;
        if (name === 'value' && val != null) el.setAttribute('value', String(val));
        return;
      }
      if (val == null || (val === false && !/^(aria|data)-/.test(name))) return;
      if (val === true && !/^(aria|data)-/.test(name)) val = '';
      if (typeof val === 'object') val = name === 'style' ? styleObj(val) : String(val);
      val = String(val);
      if (name === 'href') val = fixHref(val);
      else if (name === 'style' || name === 'fill' || name === 'stroke' || name === 'stop-color') val = tint(val);
      if (a.namespaceURI) el.setAttributeNS(a.namespaceURI, a.name, val); else el.setAttribute(name, val);
    });
    el.__on = on;
    el.__props = props;
    renderNodes(node.childNodes, scope, el);
    applyProps(el);
    return el;
  }

  function renderNodes(nodes, scope, parent) {
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      if (node.nodeType === 3) {
        parent.appendChild(document.createTextNode(node.data.indexOf('{{') >= 0 ? interp(node.data, scope) : node.data));
      } else if (node.nodeType === 1) {
        if (node.localName === 'template' && node.hasAttribute('data-sc')) {
          var kind = node.getAttribute('data-sc');
          if (kind === 'if') {
            var c = WHOLE.exec(node.getAttribute('value') || '');
            if (c && lookup(c[1], scope)) renderNodes((node.content || node).childNodes, scope, parent);
          } else if (kind === 'for') {
            var lm = WHOLE.exec(node.getAttribute('list') || '');
            var list = (lm && lookup(lm[1], scope)) || [];
            var as = node.getAttribute('as') || 'item';
            for (var k = 0; k < list.length; k++) {
              var s2 = Object.create(scope);
              s2[as] = list[k];
              s2.$index = k;
              renderNodes((node.content || node).childNodes, s2, parent);
            }
          } else if (kind === 'import') {
            var host = document.createElement('div');
            var props = {};
            Array.prototype.forEach.call(node.attributes, function (a) {
              if (a.name === 'name' || a.name === 'data-sc' || a.name.indexOf('hint-') === 0) return;
              var wm = WHOLE.exec(a.value);
              props[camel(a.name)] = wm ? lookup(wm[1], scope) : (a.value.indexOf('{{') >= 0 ? interp(a.value, scope) : a.value);
            });
            host.__imp = { name: node.getAttribute('name'), props: props };
            parent.appendChild(host);
          }
        } else {
          parent.appendChild(buildEl(node, scope));
        }
      }
    }
  }

  function applyProps(el) {
    var p = el.__props;
    if (!p) return;
    if ('value' in p && p.value != null && String(el.value) !== String(p.value)) el.value = p.value;
    if ('checked' in p) el.checked = !!p.checked;
    if ('selected' in p) el.selected = !!p.selected;
  }

  function listen(el) {
    if (!el.__on) return;
    var lis = el.__lis = el.__lis || {};
    Object.keys(el.__on).forEach(function (t) {
      if (lis[t]) return;
      lis[t] = true;
      el.addEventListener(t, function (e) {
        var h = el.__on && el.__on[t];
        if (h) h.call(null, e);
      });
    });
  }

  function same(o, n) {
    if (o.nodeType !== n.nodeType) return false;
    if (o.nodeType !== 1) return true;
    if (o.nodeName !== n.nodeName || o.namespaceURI !== n.namespaceURI) return false;
    if (!!o.__dc !== !!n.__imp) return false;
    return !n.__imp || o.__dc.name === n.__imp.name;
  }

  function patchAttrs(o, n) {
    var i, a;
    for (i = o.attributes.length - 1; i >= 0; i--) {
      a = o.attributes[i];
      if (!n.hasAttributeNS(a.namespaceURI, a.localName)) o.removeAttributeNS(a.namespaceURI, a.localName);
    }
    for (i = 0; i < n.attributes.length; i++) {
      a = n.attributes[i];
      if (o.getAttributeNS(a.namespaceURI, a.localName) !== a.value) {
        if (a.namespaceURI) o.setAttributeNS(a.namespaceURI, a.name, a.value); else o.setAttribute(a.name, a.value);
      }
    }
  }

  function patch(o, n) {
    if (o.nodeType !== 1) { if (o.data !== n.data) o.data = n.data; return; }
    if (n.__imp) { o.__dc.setProps(n.__imp.props); return; }
    patchAttrs(o, n);
    o.__on = n.__on;
    o.__props = n.__props;
    listen(o);
    morph(o, n);
    applyProps(o);
  }

  function morph(op, np) {
    var nc = Array.prototype.slice.call(np.childNodes), i;
    for (i = 0; i < nc.length; i++) {
      var o = op.childNodes[i], n = nc[i];
      if (!o) { op.appendChild(n); activate(n); }
      else if (same(o, n)) patch(o, n);
      else { op.replaceChild(n, o); unmount(o); activate(n); }
    }
    while (op.childNodes.length > nc.length) unmount(op.removeChild(op.lastChild));
  }

  function activate(n) {
    if (n.nodeType !== 1) return;
    listen(n);
    if (n.__imp && !n.__dc) {
      var inst = new Inst(defs[n.__imp.name], n.__imp.props, n);
      n.__dc = inst;
      inst.mount();
      return;
    }
    for (var c = n.firstChild; c; c = c.nextSibling) activate(c);
  }

  function unmount(n) {
    if (n.nodeType !== 1) return;
    if (n.__dc) delete insts[n.__dc.id];
    if (n.__dc && n.__dc.logic.componentWillUnmount) n.__dc.logic.componentWillUnmount();
    for (var c = n.firstChild; c; c = c.nextSibling) unmount(c);
  }

  function Inst(def, props, host) {
    this.def = def;
    this.name = def.name;
    this.host = host;
    this.props = props || {};
    this.logic = new def.Component(this.props);
    if (!this.logic.props) this.logic.props = this.props;
    if (!this.logic.state) this.logic.state = {};
    this.logic.__inst = this;
    this.id = ++instSeq;
  }
  Inst.prototype.render = function () {
    var vals = this.logic.renderVals() || {};
    var tmp = document.createElement('div');
    renderNodes(this.def.tpl, vals, tmp);
    morph(this.host, tmp);
  };
  Inst.prototype.mount = function () {
    insts[this.id] = this;
    this.render();
    if (this.logic.componentDidMount) this.logic.componentDidMount();
  };
  Inst.prototype.setProps = function (props) {
    var same = Object.keys(props).length === Object.keys(this.props).length &&
      Object.keys(props).every(function (k) { return props[k] === this.props[k]; }, this);
    this.props = props;
    this.logic.props = props;
    if (!same) this.render();
  };

  /* ---------- API ---------- */
  var st = document.createElement('style');
  st.textContent = THEME_CSS;
  document.head.appendChild(st);
  syncTheme();
  startAnim();
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-theme-set]');
    if (b) setTheme(b.getAttribute('data-theme-set'));
  });
  if (mq && mq.addEventListener) mq.addEventListener('change', function () {
    if (themePref() === 'system') { syncTheme(); Object.keys(insts).forEach(function (k) { insts[k].render(); }); }
  });

  window.DCLogic = DCLogic;
  window.DCLite = {
    mount: function (name, selector) {
      var host = document.querySelector(selector || '#root');
      return load(name).then(function (def) {
        var inst = new Inst(def, {}, host);
        host.__dc = inst;
        inst.mount();
        if (location.hash) {
          var t = document.getElementById(decodeURIComponent(location.hash.slice(1)));
          if (t) t.scrollIntoView();
        }
      });
    }
  };
})();
