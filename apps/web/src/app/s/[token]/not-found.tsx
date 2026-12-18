export default function SharedDocNotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-6 text-foreground">
      <div className="max-w-md space-y-2 text-center">
        <p className="font-mono text-xs text-muted-foreground">404</p>
        <h1 className="text-lg font-semibold">Shared document not found</h1>
        <p className="text-sm text-muted-foreground">
          This link is invalid or sharing has been disabled by the document owner.
        </p>
      </div>
    </div>
  );
}
