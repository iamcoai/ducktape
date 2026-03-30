import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { encrypt, decrypt, maskApiKey } from '@/lib/encryption';

const ENCRYPTED_KEYS = ['openrouter_api_key'];

export async function GET() {
  try {
    const settings = await prisma.appSettings.findMany();
    const result: Record<string, unknown> = {};

    for (const s of settings) {
      if (ENCRYPTED_KEYS.includes(s.key)) {
        // Return masked version for encrypted keys
        try {
          const decrypted = decrypt(s.value);
          result[s.key] = maskApiKey(decrypted);
          result[`${s.key}_set`] = true;
        } catch {
          result[s.key] = '••••••••';
          result[`${s.key}_set`] = true;
        }
      } else {
        result[s.key] = s.value;
      }
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error('Settings GET error:', error);
    return NextResponse.json({ error: 'Failed to load settings' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const { key, value } = await req.json();

    if (!key) {
      return NextResponse.json({ error: 'Key is required' }, { status: 400 });
    }

    // Encrypt sensitive keys before storage
    const storedValue = ENCRYPTED_KEYS.includes(key) ? encrypt(value) : value;

    const setting = await prisma.appSettings.upsert({
      where: { key },
      update: { value: storedValue },
      create: { key, value: storedValue },
    });

    // If it's the OpenRouter key, also update the .env runtime
    if (key === 'openrouter_api_key') {
      process.env.OPENROUTER_API_KEY = value;
    }

    return NextResponse.json({
      success: true,
      key: setting.key,
      masked: ENCRYPTED_KEYS.includes(key) ? maskApiKey(value) : undefined,
    });
  } catch (error) {
    console.error('Settings POST error:', error);
    return NextResponse.json({ error: 'Failed to save setting' }, { status: 500 });
  }
}
