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
}
