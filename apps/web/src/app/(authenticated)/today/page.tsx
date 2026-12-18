import { connection } from "next/server";

import { todayService } from "@/features/today/services/today-service";
import { TodayView } from "@/features/today/today-view";

export default async function TodayPage() {
  await connection();
  const data = await todayService.fetchTodayData();

  return <TodayView data={data} />;
}
