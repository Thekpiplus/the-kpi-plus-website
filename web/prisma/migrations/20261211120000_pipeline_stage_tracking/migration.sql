-- Pipeline tracking: close probability, stage dwell, structured stage history
ALTER TABLE `Lead` ADD COLUMN `closeProbability` INT NULL;
ALTER TABLE `Lead` ADD COLUMN `stageEnteredAt` DATETIME(3) NULL;

ALTER TABLE `LeadEvent` ADD COLUMN `fromStageId` VARCHAR(191) NULL;
ALTER TABLE `LeadEvent` ADD COLUMN `toStageId` VARCHAR(191) NULL;

-- Backfill dwell clock from createdAt for existing leads
UPDATE `Lead` SET `stageEnteredAt` = `createdAt` WHERE `stageEnteredAt` IS NULL;
