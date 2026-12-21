(function (root) {
  const rents = { aktiv: 100, passiv: 150, wirt: 200, extern: 300, privat: 300 };

  function calculate(status, kitchen, count) {
    if (!Object.hasOwn(rents, status) || !['mit', 'ohne'].includes(kitchen) ||
        !Number.isInteger(count) || count < 1 || count > 60) return null;

    const external = status === 'extern' || status === 'privat';
    const unitPrice = external ? (kitchen === 'mit' ? 5 : 3) : (kitchen === 'mit' ? 3 : 1.5);
    const rent = rents[status];
    const format = (amount) => `CHF ${amount.toFixed(2)}`;
    const total = rent + 100 + 10 + unitPrice * count;
    return `Hausmiete ${format(rent)} + Reinigung ${format(100)} + Entsorgung ${format(10)} + ${count} Gedecke à ${format(unitPrice)} = ${format(total)}`;
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { calculate };
  else root.fischerhausPricing = { calculate };
})(globalThis);
