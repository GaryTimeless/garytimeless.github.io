// The games have their own global styles. Isolate the shared navigation.
(() => {
  const bar = document.createElement('keks-bar')
  const ui = bar.attachShadow({mode:'open'})
  ui.innerHTML = `
    <style>
      :host{display:block;position:absolute;inset:0 0 auto;height:44px;z-index:4}
      nav{background:#fffaed;color:#142f54;display:flex;align-items:center;gap:clamp(10px,2vw,24px);padding:0 3vw;height:44px;font:600 clamp(12px,2.7vw,15px)/1 system-ui;box-shadow:0 2px 6px #102e4826}
      a{color:inherit;text-decoration:none;display:flex;align-items:center;min-height:44px;gap:6px}
      a:hover{text-decoration:underline}
      a:focus-visible{outline:3px solid #1977b1;outline-offset:-3px}
      a:first-child{margin-right:auto;letter-spacing:-.04em;font-size:17px;font-weight:900}
      a:nth-child(2){font-weight:800}
      @media(max-width:480px){b{display:none}}
    </style>
    <nav aria-label="KEKS.studio">
      <a href="https://keks.studio/" aria-label="KEKS.studio Startseite"><img width="30" height="30" src="/spielstand/keks.svg" alt=""><b>KEKS.studio</b></a>
      <a href="/spielstand/">← Alle Spiele</a>
      <a href="https://keks.studio/impressum/" target="_blank" rel="noopener">Impressum</a>
      <a href="https://keks.studio/datenschutz/" target="_blank" rel="noopener">Datenschutz</a>
    </nav>`
  document.body.prepend(bar)
})()
