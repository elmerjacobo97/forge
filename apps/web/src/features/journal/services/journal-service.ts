import "server-only";

import {
  DEFAULT_TIME_ZONE,
  createJournalService,
  localDate,
  type JournalEntryCreateInput,
  type JournalEntryUpdateInput,
  type WeekLog,
} from "@forge/core";

import { createInsForgeServerClient } from "@/lib/insforge/server";

export function journalTimeZone(): string {
  return process.env.FORGE_TIME_ZONE || DEFAULT_TIME_ZONE;
}

export function todayInJournalZone(): string {
  return localDate(new Date(), journalTimeZone());
}

async function core() {
  return createJournalService({
    client: await createInsForgeServerClient(),
    timeZone: journalTimeZone(),
  });
}

export const journalService = {
  async fetchWeekLog(weekStart: string, projectId?: string): Promise<WeekLog> {
    return (await core()).weekLog({ weekStart, projectId });
  },

  async createEntry(input: JournalEntryCreateInput) {
    return (await core()).create(input);
  },

  async updateEntry(entryId: string, input: JournalEntryUpdateInput) {
    return (await core()).update(entryId, input);
  },

  async deleteEntry(entryId: string): Promise<void> {
    await (await core()).delete(entryId);
  },
};
