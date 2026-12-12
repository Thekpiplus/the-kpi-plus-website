import { prisma } from "./db";

/** Access additive CRM models before/without a successful local `prisma generate`. */
export function crmExt() {
  return prisma() as ReturnType<typeof prisma> & {
    crmLeadFilterPreset: {
      findMany: (args?: object) => Promise<Array<{ id: string; userId: string; name: string; query: string; createdAt: Date; updatedAt: Date }>>;
      create: (args: { data: { userId: string; name: string; query: string } }) => Promise<unknown>;
      deleteMany: (args: { where: object }) => Promise<unknown>;
    };
    crmNoteTemplate: {
      findMany: (args?: object) => Promise<Array<{ id: string; title: string; body: string; createdBy: string | null; createdAt: Date; updatedAt: Date }>>;
      create: (args: { data: { title: string; body: string; createdBy?: string } }) => Promise<unknown>;
      delete: (args: { where: { id: string } }) => Promise<unknown>;
    };
    crmReminderRule: {
      findMany: (args?: object) => Promise<
        Array<{
          id: string;
          name: string;
          staleDays: number;
          enabled: boolean;
          notifyOwner: boolean;
          createTask: boolean;
          lastRunAt: Date | null;
          createdAt: Date;
          updatedAt: Date;
        }>
      >;
      create: (args: { data: object }) => Promise<unknown>;
      update: (args: { where: { id: string }; data: object }) => Promise<unknown>;
    };
    crmSalesTeam: {
      findMany: (args?: object) => Promise<Array<{ id: string; name: string; members?: Array<{ userId: string }> }>>;
      create: (args: { data: object }) => Promise<{ id: string }>;
      update: (args: { where: { id: string }; data: object }) => Promise<unknown>;
      delete: (args: { where: { id: string } }) => Promise<unknown>;
    };
    crmSalesTeamMember: {
      findMany: (args?: object) => Promise<Array<{ teamId: string; userId: string }>>;
      createMany: (args: { data: object[]; skipDuplicates?: boolean }) => Promise<unknown>;
      deleteMany: (args: { where: object }) => Promise<unknown>;
    };
    crmPerformanceTarget: {
      findMany: (args?: object) => Promise<Array<Record<string, unknown>>>;
      findFirst: (args?: object) => Promise<{ id: string } | null>;
      create: (args: { data: object }) => Promise<unknown>;
      update: (args: { where: { id: string }; data: object }) => Promise<unknown>;
      delete: (args: { where: { id: string } }) => Promise<unknown>;
    };
  };
}
