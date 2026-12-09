(globalThis.TURBOPACK||(globalThis.TURBOPACK=[])).push(["object"==typeof document?document.currentScript:void 0,28420,a=>{"use strict";var b=a.i(43476),c=a.i(18566),d=a.i(71645);a.s(["LoginForm",0,function(){let a=(0,c.useRouter)(),e=(0,c.useSearchParams)(),[f,g]=(0,d.useState)(""),[h,i]=(0,d.useState)(null),[j,k]=(0,d.useState)(!1),l=(0,d.useRef)(null);return(0,b.jsxs)("form",{onSubmit:async function(b){if(b.preventDefault(),!j&&f){k(!0),i(null);try{let b=await fetch("/api/auth/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({password:f})});if(!b.ok){let a=await b.json().catch(()=>null);i(a?.error??"Gagal masuk. Coba lagi."),g(""),l.current?.focus(),k(!1);return}let c=function(a){if(!a||a.length>300||!a.startsWith("/")||a.startsWith("//")||a.startsWith("/\\")||a.includes("\\")||/[\u0000-\u001F\u007F]/.test(a))return"/";try{let b=new URL(a,"http://localhost");if("http://localhost"!==b.origin||!b.pathname.startsWith("/")||b.pathname.startsWith("//"))return"/";return`${b.pathname}${b.search}${b.hash}`}catch{return"/"}}(e.get("next"));a.replace(c),a.refresh()}catch{i("Tidak bisa menghubungi server. Periksa koneksi."),k(!1)}}},className:"login-form",noValidate:!0,children:[(0,b.jsx)("label",{className:"label",htmlFor:"password",children:"Password"}),(0,b.jsx)("input",{ref:l,id:"password",name:"password",type:"password",className:"field",autoComplete:"current-password",autoFocus:!0,required:!0,value:f,onChange:a=>g(a.target.value),"aria-describedby":"login-error","aria-invalid":!!h||void 0}),(0,b.jsx)("p",{id:"login-error",className:"login-error",role:"alert","aria-live":"polite",children:h??" "}),(0,b.jsx)("button",{type:"submit",className:"btn btn-primary login-submit",disabled:j||!f,children:j?"Memeriksa…":"Masuk"}),(0,b.jsx)("style",{children:`
        .login-form {
          display: grid;
          gap: var(--space-3);
        }
        .login-submit {
          width: 100%;
        }
        .login-error {
          min-height: 1.25em;
          color: var(--danger);
          font-size: var(--text-sm);
          line-height: 1.25;
        }
        .login-error:empty {
          color: transparent;
        }
      `})]})}],28420)},18566,(a,b,c)=>{b.exports=a.r(76562)}]);