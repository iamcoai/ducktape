import { prisma } from '@/lib/prisma';

export async function generateSaleOrderNumber(): Promise<string> {
  const prefix = 'SO';
  const year = new Date().getFullYear();

  const seq = await prisma.saleOrderSequence.upsert({
    where: { prefix_year: { prefix, year } },
    create: { prefix, year, nextNumber: 2 },
    update: { nextNumber: { increment: 1 } },
  });

  const num = seq.nextNumber - 1;
  return `${prefix}-${year}-${String(num).padStart(4, '0')}`;
}

export function calculateSaleOrderTotals(
  lines: Array<{ quantity: number; unitPrice: number; taxPercent?: number; discount?: number }>
) {
  let amountUntaxed = 0;
  let amountTax = 0;

  for (const line of lines) {
    const disc = line.discount ?? 0;
    const subtotal = line.quantity * line.unitPrice * (1 - disc / 100);
    const tax = subtotal * ((line.taxPercent ?? 21) / 100);
    amountUntaxed += subtotal;
    amountTax += tax;
  }

  return {
    amountUntaxed: Math.round(amountUntaxed * 100) / 100,
    amountTax: Math.round(amountTax * 100) / 100,
    amountTotal: Math.round((amountUntaxed + amountTax) * 100) / 100,
  };
}
