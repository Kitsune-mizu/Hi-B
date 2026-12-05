export function maskEmail(email: string): string {
  const trimmed = email.trim();
  if (!trimmed) return "";

  const atIndex = trimmed.lastIndexOf("@");
  if (atIndex <= 0) {
    if (trimmed.length <= 2) return "*".repeat(trimmed.length);
    return (
      trimmed.charAt(0) +
      "*".repeat(Math.max(3, trimmed.length - 2)) +
      trimmed.charAt(trimmed.length - 1)
    );
  }

  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex);

  if (local.length === 1) {
    return `*${domain}`;
  }

  if (local.length === 2) {
    return `${local.charAt(0)}*${domain}`;
  }

  const middleStars = "*".repeat(Math.max(3, local.length - 2));
  return `${local.charAt(0)}${middleStars}${local.charAt(local.length - 1)}${domain}`;
}

export function maskPhone(phone: string): string {
  const trimmed = phone.trim();
  if (!trimmed) return "";

  const chars = Array.from(trimmed);
  const tokenIndices: number[] = [];

  chars.forEach((ch, idx) => {
    if (/[0-9A-Za-z+]/.test(ch)) {
      tokenIndices.push(idx);
    }
  });

  const total = tokenIndices.length;
  if (total <= 1) return "*";
  if (total <= 3) {
    const keepStart = 1;
    tokenIndices.forEach((charIdx, pos) => {
      if (pos >= keepStart) chars[charIdx] = "*";
    });
    return chars.join("");
  }

  const keepStart = total >= 10 ? 4 : total >= 7 ? 3 : 2;
  const keepEnd = total >= 8 ? 3 : total >= 5 ? 2 : 1;

  tokenIndices.forEach((charIdx, pos) => {
    if (pos >= keepStart && pos < total - keepEnd) {
      chars[charIdx] = "*";
    }
  });

  return chars.join("");
}