'use strict';
(() => {
  const contact = document.getElementById('whatsapp-cta');
  const linkField = document.getElementById('whatsapp-link');
  const copy = document.getElementById('copy-whatsapp');
  const feedback = document.getElementById('whatsapp-feedback');
  if (!contact || !linkField || !copy || !feedback) return;

  const syncLink = () => { linkField.value = contact.href; };
  copy.addEventListener('click', async () => {
    syncLink();
    try {
      await navigator.clipboard.writeText(linkField.value);
      feedback.textContent = 'Enlace copiado. Puedes pegarlo en tu navegador.';
    } catch {
      linkField.focus();
      linkField.select();
      linkField.setSelectionRange(0,linkField.value.length);
      let copied = false;
      try { copied = document.execCommand('copy'); } catch { /* Keep the selected link available for manual copy. */ }
      feedback.textContent = copied ? 'Enlace copiado. Puedes pegarlo en tu navegador.' : 'Mantén pulsado el enlace seleccionado y elige Copiar.';
    }
  });
  syncLink();
})();
