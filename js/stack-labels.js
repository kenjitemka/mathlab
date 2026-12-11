/* Mathlab — mobile tables: copy each column header into data-l of its cells so CSS can show it as a label
   (".stack td::before { content: attr(data-l) }"). Loaded synchronously in <head> of index.html and arga-zui.html,
   before <body> is parsed, exactly where the former inline script ran (moved out so the CSP needs no 'unsafe-inline'). */
new MutationObserver(()=>{for(const c of document.querySelectorAll('.stack td:not([data-l])')){let i=0,p=c;while(p=p.previousElementSibling)i+=p.colSpan;c.dataset.l=c.closest('table').rows[0].cells[i]?.textContent||''}}).observe(document,{childList:true,subtree:true});
