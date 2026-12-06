function digit13(stem) {
  const sum = [...stem].reduce((total, digit, index) => (
    total + Number(digit) * (index % 2 === 0 ? 1 : 3)
  ), 0);
  return String((10 - sum % 10) % 10);
}

export function normalizeIsbn(input) {
  const value = input.replace(/[\s-]/g, '').toUpperCase();
  if (/^\d{9}[\dX]$/.test(value)) {
    const sum = [...value].reduce((total, digit, index) => (
      total + (digit === 'X' ? 10 : Number(digit)) * (10 - index)
    ), 0);
    if (sum % 11 !== 0) return null;
    const stem = '978' + value.slice(0, 9);
    return stem + digit13(stem);
  }
  if (/^97[89]\d{10}$/.test(value) && value[12] === digit13(value.slice(0, 12))) {
    return value;
  }
  return null;
}
