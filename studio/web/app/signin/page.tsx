import { redirect } from "next/navigation";
import { auth, signIn } from "@/auth";
import { isAllowedEmail } from "@/lib/validate";

export const dynamic = "force-dynamic";

function safeCallback(value: string | string[] | undefined): string {
  const v = Array.isArray(value) ? value[0] : value;
  return v && v.startsWith("/") && !v.startsWith("//") ? v : "/";
}

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string | string[]; error?: string | string[] }>;
}) {
  const params = await searchParams;
  const callbackUrl = safeCallback(params.callbackUrl);
  const session = await auth();
  if (isAllowedEmail(session?.user?.email, process.env.ALLOWED_EMAILS)) redirect(callbackUrl);
  const error = Array.isArray(params.error) ? params.error[0] : params.error;

  return (
    <div className="card signin">
      <h1>Reel Studio</h1>
      <p className="muted">Type an idea, get a finished reel. Sign in with your Google account to start.</p>
      {error ? (
        <p className="notice error">
          {error === "AccessDenied"
            ? "This Google account isn't on the list of people who can use Reel Studio. Ask the owner to add it."
            : "Sign-in didn't work. Please try again."}
        </p>
      ) : null}
      <form
        action={async () => {
          "use server";
          await signIn("google", { redirectTo: callbackUrl });
        }}
      >
        <button type="submit" className="btn primary wide">
          Sign in with Google
        </button>
      </form>
    </div>
  );
}
