import { redirect } from "next/navigation";
import { connection } from "next/server";

import { getCurrentUser } from "@/features/auth/server";
import { todayService } from "@/features/today/services/today-service";
import { TodayView } from "@/features/today/today-view";

export default async function TodayPage() {
  await connection();
  const [user, data] = await Promise.all([getCurrentUser(), todayService.fetchTodayData()]);
  if (!user) redirect("/login");

  return (
    <TodayView
      userId={user.id}
      data={data}
    />
  );
}
