module.exports=[97261,a=>{"use strict";var b=a.i(7997),c=a.i(95936),d=a.i(13473),e=a.i(92277);let f={name:"circle-check",size:24,node:[["circle",{cx:"12",cy:"12",r:"10",key:"1mglay"}],["path",{d:"m16 9-5.5 5.5L8 12",key:"xofnsj"}]],aliases:["check-circle-2"]};f.node;let g=(0,e.f)(f),h={name:"external-link",size:24,node:[["path",{d:"M15 3h6v6",key:"1q9fwt"}],["path",{d:"M10 14 21 3",key:"gplh6r"}],["path",{d:"M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6",key:"a6xqqp"}]]};h.node;let i=(0,e.f)(h),j=[{title:"Database",items:[{key:"DATABASE_URL",label:"Connection string",required:!0,hint:"Supabase → Connect → Session pooler (port 5432, wajib ?sslmode=require)"}]},{title:"Keamanan",items:[{key:"AUTH_SECRET",label:"Auth secret",required:!0,hint:"Dibuat oleh npm run setup"},{key:"APP_PASSWORD_HASH",label:"Hash password",required:!0,hint:"Dibuat oleh npm run setup"},{key:"SETTINGS_ENCRYPTION_KEY",label:"Kunci enkripsi",required:!1,hint:"Dipakai fase 5 untuk mengenkripsi key AI di database"}]},{title:"Media & gambar",items:[{key:"B2_KEY_ID",label:"B2 key ID",required:!1,hint:"Application key Backblaze"},{key:"B2_APPLICATION_KEY",label:"B2 application key",required:!1,hint:"Hanya tampil sekali saat dibuat"},{key:"B2_BUCKET_NAME",label:"Bucket B2",required:!1,hint:"Bucket private"},{key:"B2_REGION",label:"Region B2",required:!1,hint:"mis. us-east-005"},{key:"B2_ENDPOINT",label:"Endpoint B2",required:!1,hint:"https://s3.<region>.backblazeb2.com"},{key:"MEDIA_API_URL",label:"media-api URL",required:!1,hint:"Service Consumet di Render"},{key:"MEDIA_API_TOKEN",label:"media-api token",required:!1,hint:"Shared secret"}]},{title:"Notifikasi",items:[{key:"VAPID_PUBLIC_KEY",label:"VAPID public",required:!1,hint:"npm run secrets -- --vapid"},{key:"VAPID_PRIVATE_KEY",label:"VAPID private",required:!1,hint:"Jangan dibagikan"},{key:"CRON_SECRET",label:"Cron secret",required:!1,hint:"Dipakai /api/keepalive; /api/cron/dispatch menyusul di fase 7"}]}];a.s(["default",0,function(){let a=j.map(a=>({...a,items:a.items.map(a=>({...a,set:!!process.env[a.key]}))})),e=a.flatMap(a=>a.items).filter(a=>a.required&&!a.set);return(0,b.jsxs)(b.Fragment,{children:[(0,b.jsxs)("header",{className:"settings-head",children:[(0,b.jsxs)("div",{children:[(0,b.jsx)("p",{className:"eyebrow",children:"Settings"}),(0,b.jsx)("h1",{className:"settings-title",children:"Pengaturan"}),(0,b.jsx)("p",{className:"muted settings-sub",children:"Status konfigurasi server. Nilai rahasia tidak pernah ditampilkan — hanya ada atau tidak ada."})]}),(0,b.jsxs)(c.default,{href:"/api/health/db",className:"btn btn-ghost",target:"_blank",children:["Cek database ",(0,b.jsx)(i,{size:14,"aria-hidden":"true"})]})]}),e.length>0?(0,b.jsxs)("div",{className:"notice notice-warn",children:[(0,b.jsx)(d.f,{size:17,"aria-hidden":"true"}),(0,b.jsxs)("div",{children:[(0,b.jsxs)("p",{className:"notice-title",children:[e.length," kunci wajib belum diisi"]}),(0,b.jsxs)("p",{className:"muted notice-body",children:["Jalankan ",(0,b.jsx)("code",{children:"npm run setup"})," di folder project, lalu isi ",(0,b.jsx)("code",{children:"DATABASE_URL"})," ","dari dialog Connect Supabase. Petunjuk lengkap ada di ",(0,b.jsx)("code",{children:"docs/panduan-dev.md"}),"."]})]})]}):(0,b.jsxs)("div",{className:"notice notice-ok",children:[(0,b.jsx)(g,{size:17,"aria-hidden":"true"}),(0,b.jsxs)("div",{children:[(0,b.jsx)("p",{className:"notice-title",children:"Konfigurasi wajib lengkap"}),(0,b.jsx)("p",{className:"muted notice-body",children:"Semua kunci yang dibutuhkan untuk berjalan sudah terisi."})]})]}),(0,b.jsxs)("section",{className:"settings-grid",children:[a.map(a=>(0,b.jsxs)("article",{className:"settings-card",children:[(0,b.jsx)("h2",{className:"settings-card-title",children:a.title}),(0,b.jsx)("ul",{className:"env-list",children:a.items.map(a=>(0,b.jsxs)("li",{className:"env-row",children:[(0,b.jsx)("span",{className:`env-dot${a.set?" env-dot-ok":""}`,"aria-hidden":"true"}),(0,b.jsxs)("div",{className:"env-main",children:[(0,b.jsxs)("p",{className:"env-label",children:[a.label,a.required?(0,b.jsx)("span",{className:"env-required",children:"wajib"}):null]}),(0,b.jsx)("p",{className:"env-hint muted",children:a.hint})]}),(0,b.jsx)("span",{className:`env-state${a.set?" env-state-ok":""}`,children:a.set?"terisi":"kosong"})]},a.key))})]},a.title)),(0,b.jsxs)("article",{className:"settings-card",children:[(0,b.jsx)("h2",{className:"settings-card-title",children:"Tampilan & identitas"}),(0,b.jsxs)("p",{className:"muted settings-note",children:["Tema dan mode warna diatur dari tombol di bilah atas atau halaman"," ",(0,b.jsx)(c.default,{href:"/tastes",children:"My Taste"}),". Pilihan disimpan di perangkat dan cookie agar tidak berkedip saat dimuat."]}),(0,b.jsxs)("p",{className:"muted settings-note",children:["Profil (nama, zona waktu, target tidur, jumlah makan, target air) tersimpan di tabel"," ",(0,b.jsx)("code",{children:"profiles"}),". Formulirnya masuk bersama fase 2."]})]}),(0,b.jsxs)("article",{className:"settings-card",children:[(0,b.jsx)("h2",{className:"settings-card-title",children:"Password"}),(0,b.jsxs)("p",{className:"muted settings-note",children:["Password disimpan sebagai hash scrypt di ",(0,b.jsx)("code",{children:".env.local"})," (lokal) atau environment Vercel (produksi). Untuk mengganti:"]}),(0,b.jsx)("pre",{className:"settings-code",children:'npm run setup -- --rotate-password "password-baru"'}),(0,b.jsxs)("p",{className:"muted settings-note",children:["Setelah database aktif, hash juga bisa disimpan di ",(0,b.jsx)("code",{children:"app_settings"})," agar pergantian password cukup lewat aplikasi. Sampai saat itu, env adalah sumbernya."]})]})]}),(0,b.jsx)("style",{children:`
        .settings-head {
          display: flex;
          flex-wrap: wrap;
          align-items: flex-end;
          justify-content: space-between;
          gap: var(--space-4);
        }
        .settings-title { font-size: clamp(1.75rem, 3vw, 2.5rem); margin-top: var(--space-1); }
        .settings-sub { font-size: var(--text-sm); max-width: 60ch; margin-top: var(--space-2); }
        .notice {
          display: flex;
          gap: var(--space-3);
          align-items: flex-start;
          padding: var(--space-4) var(--space-5, 20px);
          border: 1px solid var(--border);
          border-radius: var(--radius-card);
          font-size: var(--text-sm);
        }
        .notice svg { flex: 0 0 auto; margin-top: 2px; }
        .notice-warn { border-color: color-mix(in srgb, var(--warning) 40%, var(--border)); }
        .notice-warn svg { color: var(--warning); }
        .notice-ok { border-color: color-mix(in srgb, var(--success) 40%, var(--border)); }
        .notice-ok svg { color: var(--success); }
        .notice-title { font-weight: 600; }
        .notice-body { margin-top: 2px; max-width: 70ch; }
        .settings-grid { display: grid; gap: var(--space-6); }
        .settings-card {
          display: grid;
          gap: var(--space-3);
          align-content: start;
          padding: var(--space-6);
          border: 1px solid var(--border);
          border-radius: var(--radius-card);
          background: var(--surface);
        }
        .settings-card-title { font-size: 1rem; }
        .env-list { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-3); }
        .env-row {
          display: flex;
          align-items: center;
          gap: var(--space-3);
          padding-bottom: var(--space-3);
          border-bottom: 1px solid color-mix(in srgb, var(--border) 55%, transparent);
          font-size: var(--text-sm);
        }
        .env-row:last-child { border-bottom: none; padding-bottom: 0; }
        .env-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--danger); flex: 0 0 7px; }
        .env-dot-ok { background: var(--success); }
        .env-main { flex: 1; min-width: 0; }
        .env-label { display: flex; align-items: center; gap: var(--space-2); font-weight: 500; }
        .env-required {
          font-size: 0.5625rem;
          letter-spacing: 0.1em;
          text-transform: uppercase;
          color: var(--muted);
          border: 1px solid var(--border);
          border-radius: 4px;
          padding: 1px 4px;
        }
        .env-hint { font-size: var(--text-xs); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .env-state { font-size: var(--text-xs); color: var(--danger); white-space: nowrap; }
        .env-state-ok { color: var(--success); }
        .settings-note { font-size: var(--text-sm); max-width: 66ch; }
        .settings-code {
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: var(--text-xs);
          background: var(--surface-2);
          border: 1px solid var(--border);
          border-radius: var(--radius-control);
          padding: var(--space-3);
          overflow-x: auto;
        }
        .settings-card code {
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 0.85em;
          background: var(--surface-2);
          padding: 1px 5px;
          border-radius: 4px;
        }
        @media (min-width: 900px) {
          .settings-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        }
      `})]})},"dynamic",0,"force-dynamic","metadata",0,{title:"Settings"}],97261)},99279,function(a){a.n(a.i(97261))}];

//# sourceMappingURL=src_app_%28app%29_settings_page_tsx_129cwt3-0an2n._.js.map