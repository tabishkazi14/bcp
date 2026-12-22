import { Link, createFileRoute } from "@tanstack/react-router";
import { AuthFrame, FormMessage } from "@/components/app/auth-frame";

export const Route = createFileRoute("/setup")({
  head: () => ({
    meta: [
      { title: "First-time setup · BIA Annual Review" },
      { name: "description", content: "Create the first System Administrator account for the BIA application." },
      { property: "og:title", content: "First-time setup · BIA Annual Review" },
      { property: "og:description", content: "Create the first System Administrator account for the BIA application." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SetupPage,
});

function SetupPage() {
  return (
    <AuthFrame title="Administrator setup is locked" intro="The first administrator must be assigned by the application owner.">
      <FormMessage tone="info">
        Confirm the corporate email address for the first System Administrator in the project chat.
        Once that account is provisioned, use the emailed password reset link to set your password.
      </FormMessage>
      <Link to="/auth" className="mt-4 inline-block text-sm font-medium text-primary hover:underline">
        Back to sign in
      </Link>
    </AuthFrame>
  );
}
