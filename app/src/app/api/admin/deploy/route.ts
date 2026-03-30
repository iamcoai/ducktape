import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const [userCount, agentCount, sessionCount, fileCount] = await Promise.all([
      prisma.user.count(),
      prisma.agent.count(),
      prisma.chatSession.count(),
      prisma.knowledgeFile.count(),
    ]);

    const brand = await prisma.brandConfig.findFirst();

    return NextResponse.json({
      status: 'healthy',
      stats: {
        users: userCount,
        agents: agentCount,
        chatSessions: sessionCount,
        knowledgeFiles: fileCount,
      },
      branding: brand
        ? {
            companyName: brand.companyName,
            hasLogo: !!brand.logo,
            primaryColor: brand.primaryColor,
          }
        : null,
      environment: {
        hasOpenRouterKey: !!process.env.OPENROUTER_API_KEY,
        hasDatabase: !!process.env.DATABASE_URL,
        nodeEnv: process.env.NODE_ENV,
      },
    });
  } catch (error) {
    console.error('Deploy status error:', error);
    return NextResponse.json(
      { status: 'error', error: 'Failed to check deployment status' },
      { status: 500 }
    );
  }
}
