import 'next-auth';

declare module 'next-auth' {
  interface User {
    role?: string;
    canAccessKnowledge?: boolean;
  }

  interface Session {
    user: {
      id: string;
      email: string;
      name?: string | null;
      role: string;
      canAccessKnowledge: boolean;
    };
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    role?: string;
    id?: string;
    canAccessKnowledge?: boolean;
  }
}
