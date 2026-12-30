ALTER TABLE "DirectMessage" ALTER COLUMN "body" SET DEFAULT '';
ALTER TABLE "DirectMessage" ADD COLUMN "mediaUrl" TEXT;
ALTER TABLE "DirectMessage" ADD COLUMN "mediaType" TEXT;
ALTER TABLE "DirectMessage" ADD COLUMN "mediaName" TEXT;
ALTER TABLE "DirectMessage" ADD COLUMN "mediaSize" INTEGER;
