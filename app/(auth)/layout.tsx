export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/30 px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-bold tracking-tight">OutreachOS</h1>
          <p className="text-sm text-muted-foreground">
            AI-native multi-channel outreach
          </p>
        </div>
        {children}
      </div>
    </div>
  );
}
