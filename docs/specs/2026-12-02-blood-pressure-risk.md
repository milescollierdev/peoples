# Blood pressure risk instead of blood pressure numbers

VivaScore deliberately switches blood pressure **numbers** off: without a cuff, app stores can treat displayed BP numbers as a medical device. Instead VivaScore returns a **blood pressure risk score** (plus other risk scores). The owner has decided to keep BP numbers off. Show the risk score instead.

## 1. Replace one file exactly
Replace `base44/functions/vivascore/entry.ts` with the attached `vivascore-entry.ts.txt`, exactly as it is (drop the .txt, don't rewrite anything).

The only change: after a scan, the FaceScan record's `vivascore_results` now keeps **every** reading VivaScore returned, including `BPRiskScore_Instant`, `HyperTentionRiskProb_Instant` and other risk scores. Before, only a few types were kept.

