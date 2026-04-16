'use client';

import { useState, useEffect, type FormEvent } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { Zap, Loader2 } from 'lucide-react';

import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardFooter,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // If no users exist yet, redirect to setup
  useEffect(() => {
    fetch('/api/auth/check-setup')
      .then(r => r.json())
      .then(data => {
        if (data.needsSetup) router.replace('/setup');
      })
      .catch(() => {});
  }, [router]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const result = await signIn('credentials', {
        email,
        password,
        redirect: false,
      });

      if (result?.error) {
        setError('Ongeldig e-mailadres of wachtwoord. Probeer het opnieuw.');
      } else {
        router.push('/');
        router.refresh();
      }
    } catch {
      setError('Something went wrong. Please try again later.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-[1rem]">
      <Card className="w-full max-w-[24rem]">
        <CardHeader className="items-center text-center">
          {/* Logo */}
          <div className="mb-[0.5rem] flex h-[3rem] w-[3rem] items-center justify-center rounded-[var(--radius)] bg-primary">
            <Zap className="h-[1.5rem] w-[1.5rem] text-primary-foreground" />
          </div>
          <CardTitle className="text-[1.5rem]">COCREATORS</CardTitle>
          <p className="text-[0.875rem] text-muted-foreground">
            Inloggen op je werkruimte
          </p>
        </CardHeader>

        <form onSubmit={handleSubmit}>
          <CardContent className="flex flex-col gap-[1rem]">
            {error && (
              <div className="rounded-[var(--radius)] bg-destructive/15 p-[0.75rem] text-[0.8125rem] text-destructive">
                {error}
              </div>
            )}

            <div className="flex flex-col gap-[0.375rem]">
              <label
                htmlFor="email"
                className="text-[0.875rem] font-medium"
              >
                E-mailadres
              </label>
              <Input
                id="email"
                type="email"
                placeholder="jouw@emailadres.nl"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                disabled={loading}
              />
            </div>

            <div className="flex flex-col gap-[0.375rem]">
              <label
                htmlFor="password"
                className="text-[0.875rem] font-medium"
              >
                Wachtwoord
              </label>
              <Input
                id="password"
                type="password"
                placeholder="********"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                disabled={loading}
              />
            </div>
          </CardContent>

          <CardFooter>
            <Button
              type="submit"
              className="w-full"
              disabled={loading}
            >
              {loading && (
                <Loader2 className="mr-[0.5rem] h-[1rem] w-[1rem] animate-spin" />
              )}
              Inloggen
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
