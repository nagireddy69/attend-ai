import { redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/auth";
import { CahlSyncStatus } from "@/components/student/cahl-sync-status";

export default async function StudentCahlSyncPage() {
  const userId = await getSessionUserId();
  if (!userId) redirect("/sign-in");
  return <CahlSyncStatus />;
}
