/* Modulo contatti. Il canale principale è Netlify Forms: "Arrivato" compare solo
   se risponde bene, altrimenti si mostrano i contatti alternativi. Con data-endpoint
   (script Google Fogli, scripts/google-sheets-modulo.gs) parte anche una copia per
   il foglio, in secondo piano. Senza JavaScript è un normale POST verso /grazie.html. */
export function initForm() {
  const form = document.querySelector('[data-form]');
  if (!form) return;
  const esito = form.querySelector('[data-form-status]');
  // Ora di caricamento: lo script Google scarta invii troppo rapidi (bot) o vecchi di ore.
  const caricata = Date.now();

  form.addEventListener('invalid', (e) => e.target.setAttribute('aria-invalid', 'true'), true);
  form.addEventListener('input', (e) => {
    if (e.target.checkValidity?.()) e.target.removeAttribute('aria-invalid');
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const dati = new FormData(form);
    esito.className = 'esito';
    esito.textContent = 'Invio in corso…';
    form.classList.add('is-sending');
    try {
      const risposta = await fetch(form.getAttribute('action'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(dati).toString(),
      });
      if (!risposta.ok) throw new Error(`HTTP ${risposta.status}`);
      if (form.dataset.endpoint) {
        // Il foglio ha colonne fisse: fascia oraria e bozza vanno nel messaggio.
        const copia = new URLSearchParams(dati);
        copia.set('t', String(caricata));
        // La landing chiama i campi in un altro modo: lo script vuole questi due nomi.
        copia.set('contatto', dati.get('contatto') ?? dati.get('telefono') ?? '');
        copia.set('attivita', dati.get('attivita') ?? dati.get('locale') ?? '');
        copia.set('messaggio', [dati.get('fascia') && `Chiamare: ${dati.get('fascia')}`, dati.get('bozza') && `Bozza: ${dati.get('bozza')}`, `Da: ${dati.get('sorgente')}`].filter(Boolean).join('. '));
        fetch(form.dataset.endpoint, { method: 'POST', mode: 'no-cors', body: copia })
          .catch((errore) => console.warn('Copia nel foglio non riuscita:', errore));
      }
      form.reset();
      esito.classList.add('is-ok');
      esito.textContent = 'Arrivato. Ti richiamiamo entro un giorno lavorativo.';
    } catch (errore) {
      console.error('Invio modulo non riuscito:', errore);
      esito.classList.add('is-error');
      esito.innerHTML = 'Non è partito. Scrivici su <a href="https://wa.me/393758350800">WhatsApp</a> o chiama il <a href="tel:+393758350800">375&nbsp;835&nbsp;0800</a>.';
    } finally {
      form.classList.remove('is-sending');
    }
  });
}
