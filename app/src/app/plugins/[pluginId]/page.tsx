'use client';

import { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';

export default function PluginRedirectPage() {
  const { pluginId } = useParams<{ pluginId: string }>();
  const router = useRouter();

  useEffect(() => {
    router.replace(`/admin?tab=plugins&plugin=${encodeURIComponent(pluginId)}`);
  }, [router, pluginId]);

  return null;
}
