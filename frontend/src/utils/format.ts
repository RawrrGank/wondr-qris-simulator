export const rupiah = (n: number) => `Rp${n.toLocaleString('id-ID')}`;
/** Nama (tag 59) dan kota (tag 60) merchant dari payload EMVCo, hanya untuk tampilan. */
export const merchantInfo = (payload: string) => {
  const tags: Record<string, string> = {};
  for (let i = 0; i + 4 <= payload.length;) {
    const len = Number(payload.slice(i + 2, i + 4));
    tags[payload.slice(i, i + 2)] = payload.slice(i + 4, i + 4 + len);
    i += 4 + len;
  }
  return { name: tags['59'] ?? '', city: tags['60'] ?? '' };
};
