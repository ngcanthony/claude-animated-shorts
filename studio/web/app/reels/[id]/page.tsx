import { redirect } from "next/navigation";
import { auth } from "@/auth";
import ReelView from "@/components/ReelView";
import { isAllowedEmail } from "@/lib/validate";

export const dynamic = "force-dynamic";

export default async function ReelPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();
  if (!isAllowedEmail(session?.user?.email, process.env.ALLOWED_EMAILS)) {
    redirect(`/signin?callbackUrl=${encodeURIComponent(`/reels/${id}`)}`);
  }
  return <ReelView id={id} />;
}
