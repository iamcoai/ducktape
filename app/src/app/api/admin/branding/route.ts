import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const brand = await prisma.brandConfig.findFirst();
    return NextResponse.json(brand);
  } catch (error) {
    console.error('Branding GET error:', error);
    return NextResponse.json({ error: 'Failed to load branding' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const data = await req.json();

    const existing = await prisma.brandConfig.findFirst();

    const brand = existing
      ? await prisma.brandConfig.update({
          where: { id: existing.id },
          data: {
            companyName: data.companyName ?? existing.companyName,
            logo: data.logo ?? existing.logo,
            primaryColor: data.primaryColor ?? existing.primaryColor,
            secondaryColor: data.secondaryColor ?? existing.secondaryColor,
            favicon: data.favicon ?? existing.favicon,
            toneOfVoice: data.toneOfVoice ?? existing.toneOfVoice,
            scrapedData: data.scrapedData ?? existing.scrapedData,
            selectedCoFounder: data.selectedCoFounder ?? existing.selectedCoFounder,
          },
        })
      : await prisma.brandConfig.create({
          data: {
            companyName: data.companyName || 'COCREATORS',
            logo: data.logo,
            primaryColor: data.primaryColor || '#0066FF',
            secondaryColor: data.secondaryColor || '#1A1A2E',
            favicon: data.favicon,
            toneOfVoice: data.toneOfVoice,
            scrapedData: data.scrapedData,
            selectedCoFounder: data.selectedCoFounder || 'alex',
          },
        });

    return NextResponse.json(brand);
  } catch (error) {
    console.error('Branding POST error:', error);
    return NextResponse.json({ error: 'Failed to save branding' }, { status: 500 });
  }
}
