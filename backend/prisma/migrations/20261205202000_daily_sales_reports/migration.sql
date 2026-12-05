CREATE TABLE "DailySalesReport" (
    "id" TEXT NOT NULL,
    "reportDate" DATE NOT NULL,
    "totalOrders" INTEGER NOT NULL,
    "totalRevenue" DECIMAL(12,2) NOT NULL,
    "popularDishes" JSONB NOT NULL,
    "generatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DailySalesReport_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DailySalesReport_reportDate_key" ON "DailySalesReport"("reportDate");
CREATE INDEX "DailySalesReport_reportDate_idx" ON "DailySalesReport"("reportDate");
