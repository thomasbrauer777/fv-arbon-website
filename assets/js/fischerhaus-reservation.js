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
  let noFoodSelected = false;
  let previousSettings = '';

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
    const noFood = catering.value === 'Keine Küchenbenutzung / ohne Essen';
    kitchen.querySelector('option[value=""]').disabled = selfCatering || noFood;
    kitchen.querySelector('option[value="ohne"]').disabled = selfCatering;
    kitchen.querySelector('option[value="mit"]').disabled = noFood;
    if (selfCatering) kitchen.value = 'mit';
    if (noFood) kitchen.value = 'ohne';

    if (noFood && !noFoodSelected) {
      previousSettings = settings.value;
      settings.min = '0';
      settings.value = '0';
      settings.readOnly = true;
    } else if (!noFood && noFoodSelected) {
      settings.min = '1';
      settings.value = previousSettings;
      settings.readOnly = false;
    }
    noFoodSelected = noFood;

    const externalClub = status.value === 'extern';
    for (const id of ['verein', 'funktion']) {
      const field = document.getElementById(`reservation-${id}`);
      document.getElementById(`reservation-${id}-gruppe`).hidden = !externalClub;
      field.disabled = !externalClub;
      field.required = externalClub;
    }

    const pricing = window.fischerhausPricing;
    const breakdown = pricing.breakdown(status.value, kitchen.value, settings.valueAsNumber);
    if (!breakdown) {
      price.textContent = 'Bitte Mietkategorie, Küchenbenutzung und Anzahl Gedecke wählen.';
      priceField.value = '';
      submit.disabled = true;
      return;
    }

    const list = document.createElement('dl');
    list.className = 'reservation-price-list';
    const lines = pricing.lines(breakdown);
    for (const [index, item] of lines.entries()) {
      const row = document.createElement('div');
      row.className = 'reservation-price-row';
      if (index === lines.length - 1) row.classList.add('reservation-price-total');
      const label = document.createElement('dt');
      label.textContent = item.label;
      const value = document.createElement('dd');
      value.textContent = item.value;
      row.append(label, value);
      list.append(row);
    }
    price.replaceChildren(list);
    priceField.value = pricing.calculate(status.value, kitchen.value, settings.valueAsNumber);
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
