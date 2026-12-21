(function (root) {
  const rents = { aktiv: 100, passiv: 150, wirt: 200, extern: 300, privat: 300 };

  function breakdown(status, kitchen, count) {
    if (!Object.hasOwn(rents, status) || !['mit', 'ohne'].includes(kitchen) ||
        !Number.isInteger(count) || count < 0 || count > 60 || (count === 0 && kitchen !== 'ohne')) return null;

    const external = status === 'extern' || status === 'privat';
    const unitPrice = count === 0 ? 0 : external ? (kitchen === 'mit' ? 5 : 3) : (kitchen === 'mit' ? 3 : 1.5);
    const rent = rents[status];
    return { rent, cleaning: 100, disposal: 10, count, unitPrice, total: rent + 110 + unitPrice * count };
  }

  const format = (amount) => `CHF ${amount.toFixed(2)}`;

  function lines(price) {
    return [
      { label: 'Hausmiete', value: format(price.rent) },
      { label: 'Reinigung', value: format(price.cleaning) },
      { label: 'Entsorgung', value: format(price.disposal) },
      { label: `${price.count} Gedecke à ${format(price.unitPrice)}`, value: format(price.count * price.unitPrice) },
      { label: 'Berechneter Betrag', value: format(price.total) },
    ];
  }

  function calculate(status, kitchen, count) {
    const price = breakdown(status, kitchen, count);
    if (!price) return null;
    return `Hausmiete ${format(price.rent)} + Reinigung ${format(price.cleaning)} + Entsorgung ${format(price.disposal)} + ${price.count} Gedecke à ${format(price.unitPrice)} = ${format(price.total)}`;
  }

  const pricing = { breakdown, lines, calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = pricing;
  else root.fischerhausPricing = pricing;
})(globalThis);
