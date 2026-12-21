(() => {
  const form = document.forms.namedItem('fischerhaus-reservation');
  const status = document.getElementById('reservation-status');
  const kitchen = document.getElementById('reservation-kueche');
  const catering = document.getElementById('reservation-verpflegung');
  const settings = document.getElementById('reservation-gedecke');
  const price = document.getElementById('reservation-preis');
  const priceField = document.getElementById('reservation-preisaufstellung');
  const priceAccepted = document.getElementById('reservation-preis-akzeptiert');
  const requestDate = document.getElementById('reservation-bestaetigungsdatum');
  const submit = document.getElementById('reservation-submit');

  function updateRequestDate() {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Zurich', year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(new Date());
    const date = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
    requestDate.value = `${date.year}-${date.month}-${date.day}`;
  }

  function updatePrice() {
    priceAccepted.checked = false;
    const selfCatering = catering.value === 'Essen selbst in der Küche des FVA zubereiten';
    kitchen.querySelector('option[value=""]').disabled = selfCatering;
    kitchen.querySelector('option[value="ohne"]').disabled = selfCatering;
    if (selfCatering) kitchen.value = 'mit';

    const externalClub = status.value === 'extern';
    for (const id of ['verein', 'funktion']) {
      const field = document.getElementById(`reservation-${id}`);
      document.getElementById(`reservation-${id}-gruppe`).hidden = !externalClub;
      field.disabled = !externalClub;
      field.required = externalClub;
    }

    const summary = window.fischerhausPricing.calculate(status.value, kitchen.value, settings.valueAsNumber);
    if (!summary) {
      price.textContent = 'Bitte Mietkategorie, Küchenbenutzung und Anzahl Gedecke wählen.';
      priceField.value = '';
      submit.disabled = true;
      return;
    }

    price.textContent = summary;
    priceField.value = summary;
    submit.disabled = false;
  }

  for (const field of [status, kitchen, settings, catering]) {
    field.addEventListener('input', updatePrice);
    field.addEventListener('change', updatePrice);
  }
  form.addEventListener('submit', (event) => {
    updateRequestDate();
    if (!priceField.value) {
      event.preventDefault();
      price.textContent = 'Bitte zuerst die Kosten berechnen.';
    }
  });
  window.addEventListener('focus', updateRequestDate);
  updateRequestDate();
  updatePrice();
})();
