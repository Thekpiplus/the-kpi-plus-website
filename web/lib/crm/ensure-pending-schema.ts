import { prisma } from "./db";

/**
 * Hostinger Node builds cannot run `prisma migrate deploy` (schema-engine EACCES).
 * Apply additive CRM migrations at runtime so production stays in sync with Prisma.
 */
async function trySql(sql: string) {
  try {
    await prisma().$executeRawUnsafe(sql);
  } catch {
    // Column/table/index already exists, or a concurrent ensure already applied it.
  }
}

let pendingJob: Promise<void> | null = null;

export async function ensurePendingCrmSchema() {
  if (!pendingJob) {
    pendingJob = applyPendingCrmSchema().catch((error) => {
      pendingJob = null;
      throw error;
    });
  }
  await pendingJob;
}

async function applyPendingCrmSchema() {
  // 20261211100000_lead_qualification_fields
  await trySql("ALTER TABLE `Lead` ADD COLUMN `tags` VARCHAR(191) NOT NULL DEFAULT '[]'");
  await trySql("ALTER TABLE `Lead` ADD COLUMN `priority` VARCHAR(191) NOT NULL DEFAULT 'normal'");
  await trySql("ALTER TABLE `Lead` ADD COLUMN `roomCount` INTEGER NULL");
  await trySql("ALTER TABLE `Lead` ADD COLUMN `roomKeys` INTEGER NULL");
  await trySql("ALTER TABLE `Lead` ADD COLUMN `decisionMaker` VARCHAR(191) NOT NULL DEFAULT ''");
  await trySql("ALTER TABLE `Lead` ADD COLUMN `needs` VARCHAR(191) NOT NULL DEFAULT ''");

  // 20261211120000_pipeline_stage_tracking
  await trySql("ALTER TABLE `Lead` ADD COLUMN `closeProbability` INT NULL");
  await trySql("ALTER TABLE `Lead` ADD COLUMN `stageEnteredAt` DATETIME(3) NULL");
  await trySql("ALTER TABLE `LeadEvent` ADD COLUMN `fromStageId` VARCHAR(191) NULL");
  await trySql("ALTER TABLE `LeadEvent` ADD COLUMN `toStageId` VARCHAR(191) NULL");
  await trySql("UPDATE `Lead` SET `stageEnteredAt` = `createdAt` WHERE `stageEnteredAt` IS NULL");

  // 20261211140000_comments_and_crm_feedback
  await trySql("ALTER TABLE `LeadEvent` ADD COLUMN `visibility` VARCHAR(191) NOT NULL DEFAULT 'internal'");
  await trySql(
    "ALTER TABLE `LeadEvent` ADD COLUMN `mentionedUserIds` VARCHAR(191) NOT NULL DEFAULT '[]'",
  );
  await trySql(`
    CREATE TABLE IF NOT EXISTS \`CrmProductFeedback\` (
      \`id\` VARCHAR(191) NOT NULL,
      \`authorId\` VARCHAR(191) NOT NULL,
      \`category\` VARCHAR(191) NOT NULL,
      \`body\` TEXT NOT NULL,
      \`status\` VARCHAR(191) NOT NULL DEFAULT 'open',
      \`createdAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      \`updatedAt\` DATETIME(3) NOT NULL,
      PRIMARY KEY (\`id\`)
    ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
  `);
  await trySql(
    "CREATE INDEX `CrmProductFeedback_status_createdAt_idx` ON `CrmProductFeedback`(`status`, `createdAt`)",
  );
  await trySql("CREATE INDEX `CrmProductFeedback_authorId_idx` ON `CrmProductFeedback`(`authorId`)");

  // 20261212110000_crm_sales_teams_and_targets
  await trySql(`
    CREATE TABLE IF NOT EXISTS \`CrmSalesTeam\` (
      \`id\` VARCHAR(191) NOT NULL,
      \`name\` VARCHAR(191) NOT NULL,
      \`createdAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      \`updatedAt\` DATETIME(3) NOT NULL,
      PRIMARY KEY (\`id\`)
    ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
  `);
  await trySql(`
    CREATE TABLE IF NOT EXISTS \`CrmSalesTeamMember\` (
      \`teamId\` VARCHAR(191) NOT NULL,
      \`userId\` VARCHAR(191) NOT NULL,
      PRIMARY KEY (\`teamId\`, \`userId\`)
    ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
  `);
  await trySql("CREATE INDEX `CrmSalesTeamMember_userId_idx` ON `CrmSalesTeamMember`(`userId`)");
  await trySql(`
    CREATE TABLE IF NOT EXISTS \`CrmPerformanceTarget\` (
      \`id\` VARCHAR(191) NOT NULL,
      \`scopeType\` VARCHAR(191) NOT NULL,
      \`scopeId\` VARCHAR(191) NOT NULL,
      \`metric\` VARCHAR(191) NOT NULL,
      \`periodStart\` DATETIME(3) NOT NULL,
      \`periodEnd\` DATETIME(3) NOT NULL,
      \`value\` DOUBLE NOT NULL,
      \`updatedById\` VARCHAR(191) NULL,
      \`teamId\` VARCHAR(191) NULL,
      \`createdAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      \`updatedAt\` DATETIME(3) NOT NULL,
      PRIMARY KEY (\`id\`)
    ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
  `);
  await trySql(
    "CREATE INDEX `CrmPerformanceTarget_scopeType_scopeId_metric_periodStart_idx` ON `CrmPerformanceTarget`(`scopeType`, `scopeId`, `metric`, `periodStart`)",
  );
  await trySql(
    "CREATE INDEX `CrmPerformanceTarget_periodStart_periodEnd_idx` ON `CrmPerformanceTarget`(`periodStart`, `periodEnd`)",
  );

  // 20261212120000_lead_presets_templates_reminders
  await trySql(`
    CREATE TABLE IF NOT EXISTS \`CrmLeadFilterPreset\` (
      \`id\` VARCHAR(191) NOT NULL,
      \`userId\` VARCHAR(191) NOT NULL,
      \`name\` VARCHAR(191) NOT NULL,
      \`query\` TEXT NOT NULL,
      \`createdAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      \`updatedAt\` DATETIME(3) NOT NULL,
      PRIMARY KEY (\`id\`)
    ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
  `);
  await trySql(
    "CREATE INDEX `CrmLeadFilterPreset_userId_updatedAt_idx` ON `CrmLeadFilterPreset`(`userId`, `updatedAt`)",
  );
  await trySql(`
    CREATE TABLE IF NOT EXISTS \`CrmNoteTemplate\` (
      \`id\` VARCHAR(191) NOT NULL,
      \`title\` VARCHAR(191) NOT NULL,
      \`body\` TEXT NOT NULL,
      \`createdBy\` VARCHAR(191) NULL,
      \`createdAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      \`updatedAt\` DATETIME(3) NOT NULL,
      PRIMARY KEY (\`id\`)
    ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
  `);
  await trySql("CREATE INDEX `CrmNoteTemplate_updatedAt_idx` ON `CrmNoteTemplate`(`updatedAt`)");
  await trySql(`
    CREATE TABLE IF NOT EXISTS \`CrmReminderRule\` (
      \`id\` VARCHAR(191) NOT NULL,
      \`name\` VARCHAR(191) NOT NULL,
      \`staleDays\` INTEGER NOT NULL DEFAULT 7,
      \`enabled\` BOOLEAN NOT NULL DEFAULT true,
      \`notifyOwner\` BOOLEAN NOT NULL DEFAULT true,
      \`createTask\` BOOLEAN NOT NULL DEFAULT true,
      \`lastRunAt\` DATETIME(3) NULL,
      \`createdAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      \`updatedAt\` DATETIME(3) NOT NULL,
      PRIMARY KEY (\`id\`)
    ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
  `);
}
