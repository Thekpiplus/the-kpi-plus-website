-- Sales teams + period-bound performance targets for Lead Management reports
CREATE TABLE `CrmSalesTeam` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `CrmSalesTeamMember` (
    `teamId` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,

    PRIMARY KEY (`teamId`, `userId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE INDEX `CrmSalesTeamMember_userId_idx` ON `CrmSalesTeamMember`(`userId`);

ALTER TABLE `CrmSalesTeamMember`
  ADD CONSTRAINT `CrmSalesTeamMember_teamId_fkey`
  FOREIGN KEY (`teamId`) REFERENCES `CrmSalesTeam`(`id`)
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE `CrmPerformanceTarget` (
    `id` VARCHAR(191) NOT NULL,
    `scopeType` VARCHAR(191) NOT NULL,
    `scopeId` VARCHAR(191) NOT NULL,
    `metric` VARCHAR(191) NOT NULL,
    `periodStart` DATETIME(3) NOT NULL,
    `periodEnd` DATETIME(3) NOT NULL,
    `value` DOUBLE NOT NULL,
    `updatedById` VARCHAR(191) NULL,
    `teamId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE INDEX `CrmPerformanceTarget_scopeType_scopeId_metric_periodStart_idx`
  ON `CrmPerformanceTarget`(`scopeType`, `scopeId`, `metric`, `periodStart`);
CREATE INDEX `CrmPerformanceTarget_periodStart_periodEnd_idx`
  ON `CrmPerformanceTarget`(`periodStart`, `periodEnd`);

ALTER TABLE `CrmPerformanceTarget`
  ADD CONSTRAINT `CrmPerformanceTarget_teamId_fkey`
  FOREIGN KEY (`teamId`) REFERENCES `CrmSalesTeam`(`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;
