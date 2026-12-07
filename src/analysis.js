function compression(frames, rest, pressed) {
  if (!Number.isInteger(rest) || !Number.isInteger(pressed) ||
      rest < 0 || pressed <= rest || pressed >= frames.length) {
    return {reason: 'Marque o repouso e depois um quadro de compressão do mesmo ciclo.'};
  }
  const baseline = frames[rest].vein;
  const minimum = frames[pressed].vein;
  if (![baseline, minimum].every(v => Number.isFinite(v) && v > 0)) {
    return {reason: 'Máscara venosa ausente em um dos quadros marcados. Medida indeterminada.'};
  }
  if (minimum > baseline) {
    return {reason: 'A área aumentou entre os quadros. Revise o ciclo e as máscaras.'};
  }
  return {percent: 100 * (baseline - minimum) / baseline, baseline, minimum};
}
module.exports = {compression};
