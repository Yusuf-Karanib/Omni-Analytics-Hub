# Universal Inventory & Financial Risk Platform
**Role:** Solutions Architect / Data Analyst

### 🏗️ Cloud Architecture (Simulated AWS Stack)
- **Ingestion (S3):** `src/data/raw` simulates raw data landing in an S3 bucket.
- **Processing (AWS Glue):** `src/lib/FinancialRiskService.ts` acts as the serverless ETL logic.
- **Visualization (QuickSight/Power BI):** The Frontend Dashboard simulates a real-time BI tool.

### 💰 Business Impact
- **Metric:** Opportunity Cost of Stock-Outs in AED.
- **Formula:** `(Daily Sales * Unit Price) * Lead Time + 15% Brand Penalty`.
- **Value:** Provides CEOs with instant "Value-at-Risk" (VaR) insights to prioritize procurement.