/** Kullanıcı cihazında hareketi azalttı mı? Sayaç, uçan yaprak ve oynatma buna bakar; CSS kendi kuralıyla durur. */
export const azHareket = () => matchMedia('(prefers-reduced-motion: reduce)').matches
