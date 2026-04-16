/**
 * /portrait-studio — admin app for regenerating AI-employee portraits + intro clips.
 * Route is admin-gated by middleware; we also hard-redirect here as defense in depth.
 */
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { PortraitStudioShell } from './PortraitStudioShell';

export const metadata = {
  title: 'Portret Studio · COCREATORS',
};

export default async function PortraitStudioPage() {
  const session = await auth();
  if (!session?.user?.id) redirect('/login?callbackUrl=/portrait-studio');
  if (session.user.role !== 'ADMIN') redirect('/');
  return <PortraitStudioShell userEmail={session.user.email ?? ''} />;
}
