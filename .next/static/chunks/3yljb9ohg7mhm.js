(globalThis.TURBOPACK||(globalThis.TURBOPACK=[])).push(["object"==typeof document?document.currentScript:void 0,63885,a=>{"use strict";var b=a.i(43476),c=a.i(56420);let d={name:"check",size:24,node:[["path",{d:"M20 6 9 17l-5-5",key:"1gmf2c"}]]};d.node;let e=(0,c.f)(d);var f=a.i(96699),g=a.i(50786),h=a.i(35965),i=a.i(82102),j=a.i(76815);a.s(["default",0,function(){let{taste:a,setTaste:c,mode:d,setMode:k}=(0,i.useTheme)();return(0,b.jsxs)(b.Fragment,{children:[(0,b.jsxs)("header",{className:"taste-header",children:[(0,b.jsxs)("div",{children:[(0,b.jsx)("p",{className:"eyebrow",children:"My Taste"}),(0,b.jsx)("h1",{className:"taste-title",children:"Tampilan, sesuai selera"}),(0,b.jsx)("p",{className:"muted taste-sub",children:"Satu aplikasi, beberapa dunia. Taste menukar warna, tipografi, bentuk, dan tekstur — data dan fitur tetap sama."})]}),(0,b.jsxs)("div",{className:"mode-switch",role:"group","aria-label":"Mode warna",children:[(0,b.jsxs)("button",{type:"button",className:`mode-btn${"dark"===d?" mode-btn-active":""}`,onClick:()=>k("dark"),"aria-pressed":"dark"===d,children:[(0,b.jsx)(f.f,{size:15,"aria-hidden":"true"})," Gelap"]}),(0,b.jsxs)("button",{type:"button",className:`mode-btn${"light"===d?" mode-btn-active":""}`,onClick:()=>k("light"),"aria-pressed":"light"===d,children:[(0,b.jsx)(h.f,{size:15,"aria-hidden":"true"})," Terang"]})]})]}),(0,b.jsx)("section",{className:"taste-grid",children:j.f.map(d=>{let f=a===d.slug;return(0,b.jsxs)("article",{className:`taste-card${f?" taste-card-active":""}`,style:{background:d.preview.bg,color:d.preview.fg,borderColor:f?d.preview.accent:void 0},children:[(0,b.jsxs)("div",{className:"taste-art",style:{background:`radial-gradient(120% 120% at 20% 0%, ${d.preview.accent}33, transparent 55%), linear-gradient(135deg, ${d.preview.surface}, ${d.preview.bg})`},"aria-hidden":"true",children:[(0,b.jsx)("span",{className:"taste-art-bar",style:{background:d.preview.accent}}),(0,b.jsx)("span",{className:"taste-art-bar",style:{background:d.preview.accent2,width:"38%"}}),(0,b.jsx)("span",{className:"taste-art-line",style:{background:d.preview.fg,opacity:.5}}),(0,b.jsx)("span",{className:"taste-art-line",style:{background:d.preview.fg,opacity:.28,width:"62%"}})]}),(0,b.jsxs)("div",{className:"taste-body",children:[(0,b.jsxs)("div",{className:"taste-meta",children:[(0,b.jsx)("h2",{className:"taste-name",children:d.name}),(0,b.jsx)("span",{className:"taste-era",children:d.era})]}),(0,b.jsx)("p",{className:"taste-note",children:d.note}),(0,b.jsxs)("div",{className:"taste-foot",children:[(0,b.jsx)("div",{className:"swatches","aria-hidden":"true",children:[d.preview.bg,d.preview.surface,d.preview.accent,d.preview.accent2].map(a=>(0,b.jsx)("span",{style:{background:a}},a))}),(0,b.jsx)("button",{type:"button",className:"taste-apply",onClick:()=>c(d.slug),disabled:f,children:f?(0,b.jsxs)(b.Fragment,{children:[(0,b.jsx)(e,{size:14,"aria-hidden":"true"})," Aktif"]}):"Pakai"})]})]})]},d.slug)})}),(0,b.jsxs)("section",{className:"taste-next",children:[(0,b.jsx)(g.f,{size:18,"aria-hidden":"true"}),(0,b.jsxs)("div",{children:[(0,b.jsx)("h2",{className:"taste-next-title",children:"Taste milikmu sendiri"}),(0,b.jsxs)("p",{className:"muted",children:["Pengaturan untuk membuat taste baru sudah disiapkan di database (tabel"," ",(0,b.jsx)("code",{children:"tastes"}),"): palet, pasangan font, radius, tekstur, dan scene 3D. Antarmuka pembuatnya masuk di fase 2 bersama pengaturan profil."]})]})]}),(0,b.jsx)("style",{children:`
        .taste-header {
          display: flex;
          flex-wrap: wrap;
          align-items: flex-end;
          justify-content: space-between;
          gap: var(--space-4);
        }
        .taste-title { font-size: clamp(1.75rem, 3vw, 2.5rem); margin-top: var(--space-1); }
        .taste-sub { font-size: var(--text-sm); max-width: 56ch; margin-top: var(--space-2); }
        .mode-switch {
          display: flex;
          gap: 2px;
          padding: 3px;
          border: 1px solid var(--border);
          border-radius: 999px;
          background: var(--surface);
        }
        .mode-btn {
          display: inline-flex;
          align-items: center;
          gap: var(--space-2);
          min-height: 34px;
          padding: 0 var(--space-3);
          border: none;
          border-radius: 999px;
          background: transparent;
          color: var(--muted);
          font-size: var(--text-xs);
          cursor: pointer;
        }
        .mode-btn-active { background: var(--surface-2); color: var(--fg); }
        .taste-grid { display: grid; gap: var(--space-6); }
        .taste-card {
          display: grid;
          grid-template-rows: 150px auto;
          border: 1px solid var(--border);
          border-radius: var(--radius-card);
          overflow: hidden;
        }
        .taste-card-active { border-width: 2px; }
        .taste-art { display: grid; align-content: center; gap: 10px; padding: var(--space-6); }
        .taste-art-bar { display: block; height: 10px; width: 64%; border-radius: 3px; }
        .taste-art-line { display: block; height: 5px; width: 84%; border-radius: 2px; }
        .taste-body { display: grid; gap: var(--space-3); padding: var(--space-4); background: var(--surface); color: var(--fg); }
        .taste-meta { display: flex; align-items: baseline; justify-content: space-between; gap: var(--space-3); }
        .taste-name { font-size: 1.125rem; color: var(--fg); }
        .taste-era {
          font-size: 0.625rem;
          letter-spacing: 0.14em;
          text-transform: uppercase;
          color: var(--accent);
        }
        .taste-note { font-size: var(--text-sm); color: var(--muted); }
        .taste-foot { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); }
        .swatches { display: flex; }
        .swatches span { width: 18px; height: 18px; border-radius: 50%; border: 2px solid var(--surface); margin-left: -5px; }
        .swatches span:first-child { margin-left: 0; }
        .taste-apply {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          min-height: 44px;
          padding: 0 var(--space-4);
          border: 1px solid var(--accent);
          border-radius: 999px;
          background: var(--accent);
          color: var(--on-accent);
          font-size: var(--text-xs);
          font-weight: 600;
          cursor: pointer;
        }
        .taste-apply:disabled {
          background: transparent;
          color: var(--accent);
          cursor: default;
        }
        .taste-next {
          display: flex;
          gap: var(--space-3);
          align-items: flex-start;
          padding: var(--space-5, 20px) var(--space-6);
          border: 1px dashed var(--border);
          border-radius: var(--radius-card);
          font-size: var(--text-sm);
        }
        .taste-next svg { color: var(--accent); flex: 0 0 auto; margin-top: 2px; }
        .taste-next-title { font-size: 1rem; margin-bottom: var(--space-1); }
        .taste-next code {
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 0.8125em;
          background: var(--surface-2);
          padding: 1px 5px;
          border-radius: 4px;
        }
        @media (min-width: 640px) {
          .taste-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        }
        @media (min-width: 1200px) {
          .taste-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
        }
      `})]})}],63885)}]);