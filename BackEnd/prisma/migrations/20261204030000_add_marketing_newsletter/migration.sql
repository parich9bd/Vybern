CREATE TYPE "NewsletterSubscriberStatus" AS ENUM ('SUBSCRIBED', 'UNSUBSCRIBED');
CREATE TYPE "MarketingCampaignStatus" AS ENUM ('DRAFT', 'SCHEDULED', 'ARCHIVED');
CREATE TYPE "MarketingEventType" AS ENUM ('SUBSCRIBED', 'UNSUBSCRIBED', 'DELIVERED', 'OPENED', 'CLICKED');

CREATE TABLE "NewsletterSubscriber" (
  "id" TEXT NOT NULL,
  "email" VARCHAR(254) NOT NULL,
  "status" "NewsletterSubscriberStatus" NOT NULL DEFAULT 'SUBSCRIBED',
  "locale" VARCHAR(5),
  "consentVersion" VARCHAR(40) NOT NULL,
  "consentedAt" TIMESTAMP(3) NOT NULL,
  "subscribedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "unsubscribedAt" TIMESTAMP(3),
  "unsubscribeTokenHash" CHAR(64) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "NewsletterSubscriber_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "NewsletterSubscriber_email_key" ON "NewsletterSubscriber"("email");
CREATE UNIQUE INDEX "NewsletterSubscriber_unsubscribeTokenHash_key" ON "NewsletterSubscriber"("unsubscribeTokenHash");
CREATE INDEX "NewsletterSubscriber_status_subscribedAt_idx" ON "NewsletterSubscriber"("status", "subscribedAt");

CREATE TABLE "MarketingCampaign" (
  "id" TEXT NOT NULL,
  "status" "MarketingCampaignStatus" NOT NULL DEFAULT 'DRAFT',
  "scheduledAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MarketingCampaign_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "MarketingCampaign_status_scheduledAt_idx" ON "MarketingCampaign"("status", "scheduledAt");

CREATE TABLE "MarketingCampaignTranslation" (
  "id" TEXT NOT NULL,
  "campaignId" TEXT NOT NULL,
  "locale" VARCHAR(5) NOT NULL,
  "subject" VARCHAR(160) NOT NULL,
  "preview" VARCHAR(320),
  "body" TEXT NOT NULL,
  CONSTRAINT "MarketingCampaignTranslation_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "MarketingCampaignTranslation_campaignId_locale_key" ON "MarketingCampaignTranslation"("campaignId", "locale");
ALTER TABLE "MarketingCampaignTranslation" ADD CONSTRAINT "MarketingCampaignTranslation_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "MarketingCampaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "MarketingEvent" (
  "id" TEXT NOT NULL,
  "type" "MarketingEventType" NOT NULL,
  "campaignId" TEXT,
  "subscriberId" TEXT,
  "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "metadata" JSONB,
  CONSTRAINT "MarketingEvent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "MarketingEvent_campaignId_type_occurredAt_idx" ON "MarketingEvent"("campaignId", "type", "occurredAt");
CREATE INDEX "MarketingEvent_subscriberId_type_occurredAt_idx" ON "MarketingEvent"("subscriberId", "type", "occurredAt");
ALTER TABLE "MarketingEvent" ADD CONSTRAINT "MarketingEvent_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "MarketingCampaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "MarketingEvent" ADD CONSTRAINT "MarketingEvent_subscriberId_fkey" FOREIGN KEY ("subscriberId") REFERENCES "NewsletterSubscriber"("id") ON DELETE SET NULL ON UPDATE CASCADE;
