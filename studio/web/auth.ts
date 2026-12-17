import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { isAllowedEmail } from "@/lib/validate";

// AUTH_SECRET, AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET are read from the environment by Auth.js.
export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [Google],
  pages: { signIn: "/signin", error: "/signin" },
  session: { strategy: "jwt" },
  callbacks: {
    signIn({ user, profile }) {
      const verified = (profile as { email_verified?: boolean } | undefined)?.email_verified !== false;
      return verified && isAllowedEmail(user.email, process.env.ALLOWED_EMAILS);
    },
  },
});
