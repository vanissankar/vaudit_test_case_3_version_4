function hashToInt(input: string) {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function deriveBankHighlights(fileName: string, fileSize: number) {
  const seed = hashToInt(`bank:${fileName}:${fileSize}`);
  const bankCount = 1 + (seed % 2); // 1..2 banks

  const banks = ["ICICI Bank", "HDFC Bank", "SBI Bank", "Axis Bank"];
  const highlights = [];

  for (let i = 0; i < bankCount; i++) {
    const bankName = banks[(seed + i) % banks.length];
    const accNo = String(1000000000 + ((seed + i * 97) % 8999999999));
    const totalCredits = 120000 + ((seed + i * 33) % 650000);
    const totalDebits = totalCredits - (seed % 7 === 0 ? (seed % 12000) : (seed % 9500));
    const closingBalance = Math.max(0, totalCredits - totalDebits);

    highlights.push({
      bankName,
      accNo,
      totalCredits,
      totalDebits,
      closingBalance
    });
  }

  return highlights;
}

