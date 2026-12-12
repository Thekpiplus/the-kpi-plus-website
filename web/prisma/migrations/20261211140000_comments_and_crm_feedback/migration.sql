-- Lead comment visibility + mentions
ALTER TABLE `LeadEvent` ADD COLUMN `visibility` VARCHAR(191) NOT NULL DEFAULT 'internal';
ALTER TABLE `LeadEvent` ADD COLUMN `mentionedUserIds` VARCHAR(191) NOT NULL DEFAULT '[]';

-- Staff feedback about the CRM product (not tied to a lead)
CREATE TABLE `CrmProductFeedback` (
    `id` VARCHAR(191) NOT NULL,
    `authorId` VARCHAR(191) NOT NULL,
    `category` VARCHAR(191) NOT NULL,
    `body` TEXT NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'open',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE INDEX `CrmProductFeedback_status_createdAt_idx` ON `CrmProductFeedback`(`status`, `createdAt`);
CREATE INDEX `CrmProductFeedback_authorId_idx` ON `CrmProductFeedback`(`authorId`);
