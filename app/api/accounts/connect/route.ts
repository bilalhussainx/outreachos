import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createHostedAuthLink, type ConnectProvider } from '@/lib/unipile/accounts';

const schema = z.object({
  provider: z.enum(['linkedin', 'gmail']),
});

const PROVIDER_MAP: Record<string, ConnectProvider> = {
  linkedin: 'LINKEDIN',
  gmail: 'GOOGLE',
};

// POST /api/accounts/connect { provider } -> { url } hosted-auth link to redirect to.
export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid provider' }, { status: 400 });
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin;

  try {
    const url = await createHostedAuthLink({
      userId: user.id,
      providers: [PROVIDER_MAP[parsed.data.provider]],
      appUrl,
    });
    return NextResponse.json({ url });
  } catch (err) {
    return NextResponse.json(
      { error: `Could not start connection: ${(err as Error).message}` },
      { status: 502 }
    );
  }
}
