/**
 * Credential resolvers for Portrait Studio adapters.
 * Reads from the existing ProviderConnection table via auth-profiles helpers.
 */

import { prisma } from '@/lib/prisma';
import {
  getDecryptedCredential,
  resolveProviderCredentialOrder,
} from '@/lib/providers/auth-profiles';
import { CredentialMissingError } from './types';

async function resolveApiKey(
  userId: string,
  provider: string,
  mediaProvider: 'openai' | 'fal-seedream' | 'fal-seedance'
): Promise<string> {
  const connections = await resolveProviderCredentialOrder(userId, provider);
  const apiKeyConn = connections.find(
    (c) => c.authType === 'api_key' && c.isActive
  );
  if (!apiKeyConn) {
    throw new CredentialMissingError(mediaProvider);
  }
  const decrypted = await getDecryptedCredential(apiKeyConn.id);
  if (!decrypted?.apiKey) {
    throw new CredentialMissingError(mediaProvider);
  }
  return decrypted.apiKey;
}

export async function getOpenAIApiKey(userId: string): Promise<string> {
  return resolveApiKey(userId, 'openai', 'openai');
}

export async function getFalApiKey(userId: string): Promise<string> {
  return resolveApiKey(userId, 'fal', 'fal-seedream');
}

/** Returns whether the user has any active api_key connection for the given provider. */
export async function hasApiKey(
  userId: string,
  provider: 'openai' | 'fal'
): Promise<boolean> {
  const n = await prisma.providerConnection.count({
    where: {
      userId,
      provider,
      isActive: true,
      authType: 'api_key',
    },
  });
  return n > 0;
}

export { CredentialMissingError };
