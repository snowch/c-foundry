# Actual optional reference range qualification: independent terminal PASS

Run 47728480175 attempt 1, exact launcher 0c218af28335c42f73fc806213945704f574583e (tree 44abbc03...), pinned source 1ddfd405ad73c67124773b62ab621124b25cd73f, exact tree e87bc5cfbdd2d758c4094f0ec1a20d21491ccb7b = current actual main 8cdf94ae tree. All 6 jobs success. Actual wall 19m00 (01:21:19–01:40:19 UTC), summed job durations 61m00 (not billed runner time). Producer 43s, four lanes start 3s after producer complete, union 15s starts 3s after final lane complete.

| Actual lane | Job ID | Duration | Reference stage | Links/TUs/header snapshots | Compile+link/Test (s) |
|---|---:|---:|---:|---|---:|
| core parts 5–6 | 146332399785 | 1076s | 963.080s | 16/88/384 | 868.275/1.649 |
| advanced query/transaction | 146332399730 | 863s | 758.887s | 8/92/192 | 707.443/1.137 |
| advanced coordination/versions | 146332399781 | 781s | 673.708s | 4/56/96 | 634.935/1.072 |
| advanced journal/service | 146332399794 | 882s | 796.819s | 6/96/144 | 762.475/1.210 |
| actual union | 146338509475 | 15s | replay only | 34/332/816 | 2973.128/5.068 sum |

Actual downloaded raw evidence (not synthetic). Each ZIP path below is beneath /workspace/attachments; full hashes independently recomputed.

| Artifact ID | Bytes | Relative downloaded path | SHA-256 |
|---:|---:|---|---|
| 16021318561 | 18065 | c85016c0-4fcc-40f0-9903-a34c5c79b876/github-actions-artifact-16021318561.zip | 1be23a4a8946f411ad8c186f991d3c2e7d574438fd171f5f151d6b8e7081fa6f |
| 16021022818 | 16135 | 9701fb2f-f717-4991-8b13-58f216573045/github-actions-artifact-16021022818.zip | 55c052e4577eeca82b64e2036a0cc03fe474ae5f3d8cbc154b06185bf2a2134d |
| 16021676271 | 12969 | 7e10e6b1-6887-4c97-9e94-b7c74f3a2937/github-actions-artifact-16021676271.zip | 835b869d14208e500f6b6204482bdb887adb2df80f907cc371c07d24240d2801 |
| 16020388690 | 14639 | 86fe705a-5f42-43e7-806e-45af5e41d052/github-actions-artifact-16020388690.zip | 90ae20e08d55b749d80e5271c7618a4221dfed834d963bb958b1d39403036dfd |
| 16020868967 | 4180 | 338b99eb-2b2c-4007-9592-6dec47fff2bd/github-actions-artifact-16020868967.zip | 64de549e0d013265d7ebe708ac12bb19e71dd54a1bd7f327ccda602d31d1a1a8 |

Independent local re-execution of corrected adapter's union verification against all downloaded range raw evidence and exact pinned host source: PASS 34 actual fresh reference links/332 TUs/816 project-header snapshots and 42 unique frame/profile nonces. Original complete reference callback/profile/source/header oracle replay only, not a new guest compile. Independently verified 32 referenced raw file hashes and common lineage fields from four receipts. Common site fingerprint 65532d5ab90764c63564212f997cfc222566242703bafaf4a47efb157d3c09b0; site tar SHA e0cf335a2df9e43249f3552343233a7723a5a2f11fe9ff53d32b8e591f7e4096; builder receipt SHA a5539b1c3646ef892b7a2722100634a25a8a3041aabd0f00152bde01f18d2dda. Site artifact 16020284119 (500562642 bytes, uploaded ZIP digest 8f8f1a9009c615b848a3cbe90038020e3c1445ae16fd4ae21dec2353301e0b65), exact launcher run linkage confirmed via union's actual site metadata. Producer evidence artifact 16020009044; producer logs show locked 41/41, actual build 23.226s and 500561920-byte site tar. Common lineage nonce ed974f77f37b8c13c74b2f2d8bd72cba543104a68554580b2146326acaeacbf0; 42 guest frame/profile unique nonces are separate.

Observed comparison: same-tree required #161 unsplit reference stage 4190.214s (compile+link3902.956s, test5.964s; full counts same), optional four actual stage sum3192.494s, compile+link2973.128s. Optional wall19m includes setup+union; unsplit reference stage69m50s excludes setup. Not controlled for runners, queue, simultaneous work, or different scaffolding; no causal speedup, CPU hardware or billing claim. The optional result is not required gate, full fresh cumulative learner/restore, publication, or permission to merge. Current separate actual main production still in progress.

No source/remote mutations performed.
