# EC 一體化倉庫管理方案與 PRD 增量草案

2026-12-02 · WAREHOUSE-INTEGRATED-V1 · 基線 `main eaa99fd` · 待內部評審

一期候選在 EC 收口物料、供應商價格、MR、採購收貨、備料、領退及流水。新模組共六頁，舊備貨及採購頁保留歷史查詢與既有入口。候選的庫存及交易使用瀏覽器本機資料。正式資料主責、階段供料簽認及倉管自主申料的權限仍待香港客戶確認。

依據包括實測宜搭 Schema、歷史同步演示、角色工作台 W-1、待決項與 11 月 30 日內部決定、資料頁及抽屜設計規範。[宜搭欄位映射](../../mr-bridge/src/fieldMap.js) · [倉庫通同步演示](09-warehouse-tong-sync-demo.md) · [W-1 工作台](2026-11-08-pc-role-workbenches/PROPOSAL.md) · [待決項](../knowledge/05-pending/OPEN-QUESTIONS.md) · [分批到貨與完工決定](../knowledge/decisions/DEC-20261130-普通维修分批到货与完工口径.md) · [UI 與 QA 規範](../governance/PROTOTYPE-UI-AND-QA-STANDARD.md)

## 架構取捨

| 比較項 | 宜搭倉庫通外部對接（mr-bridge） | EC 內置輕量倉庫 |
| --- | --- | --- |
| 資料一致性 | 工單、報價在 EC。倉儲主責待定。跨系統編號對照、去重、重試和定期對帳均需維護。 | EC 以貨品編號、MR 行、PO 行、工單與單據流水串接。正式版同一資料庫交易更新庫存、單據與通知事件。 |
| 運維成本 | 維護 API 與憑證、兩套表單、欄位變更及錯誤回補。可沿用宜搭流程和使用者習慣。 | 減少同步接點。EC 承擔庫存準確性、異常處理、遷移、權限與稽核。 |
| 權限統一 | 分別管理 EC 角色、宜搭權限群組與釘釘員工對照。 | 依 EC 角色及工單範圍授權。採購、備料、派工及財務分開授權。 |
| 審批及回寫時效 | 由外部流程及橋接回傳決定，重試和資料補回可能延遲。術語及狀態須逐一對照。 | 過賬時即時更新。主管收到階段物料通知後安排施工。審批線由正式決策定義。 |

候選採用內置欄位與本機交易，停用報價中單向宜搭寫入 MR。歷史宜搭實例號可追溯。若客戶採用內置模式，先做庫存盤點及期初匯入演練，對照貨品、供應商、未結 MR／PO 與已收量，雙方核對後切換唯一寫入方；切換前只做唯讀比對。若保留橋接，MR 擬以來源單據及版本做冪等鍵，外部實例 ID 與輸入快照供對帳。

## 四表完整映射

以 2026-09-27 的 `fieldMap.js` 為準。以下 EC 名稱為正式 PRD 建議，候選前端可使用簡化欄位。產品及 PO 入庫等下拉值以客戶確認後的字典建立；來源檔未列明的原始選項值保留待查。

### 產品信息（10 欄）

表單 UUID `FORM-HT866U9151NDSK4993GFJCG4K9JL2DBXFHULLH`。

| 宜搭欄位 | Schema 鍵及 field ID | EC 一期欄位與映射 |
| --- | --- | --- |
| 貨品名稱 | `name` · `textField_lluh6s8y` | Product.name |
| 貨品編號 | `code` · `textField_mrxfgkng` | Product.code，唯一業務鍵 |
| EC 貨物類型 | `ecType` · `selectField_lluief3n` | Product.ecType，分類字典 |
| 規格 | `spec` · `textField_lluief3m` | Product.spec |
| 單位 | `unit` · `selectField_lluief3o` | Product.unit，單位字典 |
| 品牌（Model） | `brand` · `textField_tzjw1xk58` | Product.brand |
| 產地 | `origin` · `textField_msorv8v8` | Product.origin |
| 產品編號 | `productNo` · `serialNumberField_lluh6s8x` | Product.productNo，流水號 |
| 銷售價格 | `salesPrice` · `numberField_lluief3q` | Product.salesPrice，HKD |
| 成本單價 | `costPrice` · `numberField_lluief3r` | Product.costPrice，HKD |

### 供應商價格（8 欄）

表單 UUID `FORM-0B1995EDEF8D438C8D799F0218E9119AQ325`。

| 宜搭欄位 | Schema 鍵及 field ID | EC 一期欄位與映射 |
| --- | --- | --- |
| 供應商名稱 | `supplierName` · `textField_lzwaqnw7` | Supplier.name 和報價快照 |
| 供應商編碼 | `supplierCode` · `textField_lzwaqnw6` | Supplier.code，與貨品編號組成唯一鍵 |
| 貨品編號 | `productCode` · `textField_lluou1c5` | SupplierPrice.productCode，關聯 Product.code |
| 產品名稱 | `productName` · `textField_llvlifra` | Product.name（顯示及匯出快照） |
| 產品規則 | `productRule` · `textField_lluou1c6` | 規格對應 Product.spec，遷移時保留原值供核對 |
| 產品單位 | `productUnit` · `textField_lluou1c7` | Product.unit |
| 產品分類 | `productCategory` · `textField_lluou1c8` | Product.ecType |
| 採購單價 | `purchasePrice` · `numberField_llxl4d3o` | SupplierPrice.purchasePrice，轉 PO 時帶入 |

### MR 表單主表（13 欄）

表單 UUID `FORM-FF9A60A90BD2454CBD0234703EA3462A3DDK`。

| 宜搭欄位 | Schema 鍵及 field ID | EC 一期欄位與映射 |
| --- | --- | --- |
| MR 號碼 | `mrNo` · `textField_mt84dlj5` | MR.id，保留歷史外部號於 externalMrNo |
| 場地 | `site` · `textField_2xpc2qtt5` | MR.site，來源工單地址可帶入 |
| 結算價格 | `settlementPrice` · `numberField_2xpd5hrya` | MR.settlementPrice，結算快照，原型未收集 |
| 利潤率 | `profitRate` · `numberField_2xpd7jwbn` | MR.profitRate，口徑待確認，原型未計算 |
| 完成日期 | `completionDate` · `dateField_2xpd9b40y` | MR.completionDate，待定義正式完結事件，不能取代工單完工日期 |
| 類型 | `category` · `radioField_2xpdbbl2r` | MR.category，M／P／I 對應真實選項 |
| 申請人 | `applicant` · `employeeField_2xpc11nsm` | MR.applicantId，原型存顯示名，遷移映射釘釘員工 ID |
| 合約總價 | `contractAmount` · `numberField_2xpd4aqt2` | MR.contractAmount，成交版本快照 |
| 利潤 | `profit` · `numberField_2xpd6rsdb` | MR.profit，口徑待確認，原型未計算 |
| 日期 | `date` · `dateField_2xpd8psik` | MR.createdAt，保留時區及時間戳 |
| 工程項目 | `projectDesc` · `textareaField_2xpc330r7` | MR.projectDesc |
| 物料明細 | `items` · `tableField_mt82hr87` | MR.lines，對應下一張表 |
| Quotation Ref | `quotationRef` · `textField_lcmq1gy22` | MR.quoteRef，取報價 ourRef，另存 quotationId 做關聯 |

### MR 物料明細（18 欄）

表單 UUID `FORM-FF9A60A90BD2454CBD0234703EA3462A3DDK`。

| 宜搭欄位 | Schema 鍵及 field ID | EC 一期欄位與映射 |
| --- | --- | --- |
| 物料名稱關聯 | `materialRef` · `associationFormField_mt84dlj2` | MRLine.supplierPriceId，遷移保留關聯實例 ID；EC 先配對貨品，轉 PO 再選供應商 |
| 物料名稱文本 | `materialNameText` · `textField_mtgp1s29` | MRLine.name，保留需求快照 |
| 物料編號 | `materialCode` · `textField_mt82hr88` | MRLine.productCode，對應 Product.code |
| 預算數量 | `budgetQty` · `numberField_mt82hr8b` | MRLine.budgetQty（候選 qty） |
| 物料單位 | `unit` · `textField_mt84dlj4` | MRLine.unit |
| 規格／型號 | `spec` · `textField_mt82hr89` | MRLine.spec |
| 物料分類 | `category` · `textField_mt84dlj3` | MRLine.category，來自 Product.ecType |
| 品牌 | `brand` · `textField_mtgm2fgt` | MRLine.brand |
| 預算單價 | `budgetUnitPrice` · `numberField_mtgm2fgu` | MRLine.budgetUnitPrice（候選 unitPrice） |
| 預算金額 | `budgetAmount` · `numberField_mtgm2fgx` | 需求數量 × 預算單價 |
| 實際數量 | `actualQty` · `numberField_mtgm2fgy` | 各 PO 行已收數量加總 |
| 實際單價 | `actualUnitPrice` · `numberField_mtgm2fgz` | 實際入庫金額 ÷ 實際數量，有收貨才生成 |
| 實際金額 | `actualAmount` · `numberField_mtgm2fh0` | 逐批實收量 × 對應 PO 行價後加總 |
| 供應商 | `supplier` · `textField_mtii86g2` | 關聯 PO 的供應商集合，歷史文本保留 |
| 判頭 | `contractor` · `textField_mtgm2fh2` | MRLine.contractor，保留舊值，原型未收集 |
| 備註（銷售） | `salesRemark` · `textareaField_mtgm2fh3` | MRLine.salesRemark，保留舊值，原型未收集 |
| 備註（採購） | `purchaseRemark` · `textareaField_mtgm2fh4` | MRLine.purchaseRemark，原型在 PO 層收集備註 |
| 採購單號 | `purchaseOrderNo` · `textField_mtgm2fh5` | MRLine.purchaseOrderIds，支援同一行拆多 PO |

### 採購訂單主表（10 欄）

表單 UUID `FORM-DJC666A16MPDWNE4AVZ0F9N4QBSX3AOPVIULLC`。

| 宜搭欄位 | Schema 鍵及 field ID | EC 一期欄位與映射 |
| --- | --- | --- |
| 採購訂單號 | `orderNo` · `textField_wbgw1oz4s` | PO.id，外部號保存於 externalOrderNo |
| 選擇 MR | `mrRef` · `associationFormField_89kt1gybh` | PO.mrId，關聯 MR |
| MR 號碼文本 | `mrNoText` · `textField_mt2d2869` | PO.mrNoText，顯示及歷史快照 |
| 供應商名稱關聯 | `supplierRef` · `associationFormField_lluk25g9` | PO.supplierCode，關聯供應商，保留原關聯實例 ID |
| 供應商名稱文本 | `supplierNameText` · `textField_lq3i3x92` | PO.supplierName，快照 |
| 日期 | `orderDate` · `dateField_llukdke0` | PO.date，香港日期 |
| 需到貨日期 | `expectedDate` · `dateField_llukdke3` | PO.expectedDate，香港日期 |
| 備註 | `remark` · `textareaField_lsx0k244` | PO.remark |
| 入庫狀態 | `inboundStatus` · `radioField_llxdq586` | 按本單明細應收與實收計為待入庫／部分入庫／已入庫 |
| 採購產品明細 | `items` · `tableField_lluk25ga` | PO.lines，對應下一張表 |

### 採購訂單明細（7 欄）

表單 UUID `FORM-DJC666A16MPDWNE4AVZ0F9N4QBSX3AOPVIULLC`。

| 宜搭欄位 | Schema 鍵及 field ID | EC 一期欄位與映射 |
| --- | --- | --- |
| 產品名稱 | `productName` · `textField_lr0ft66m` | POLine.name，訂單快照 |
| 貨品編號 | `productCode` · `textField_lluk25gd` | POLine.code，另存 mrLineId |
| 採購數量 | `qty` · `numberField_llukdke4` | POLine.qty |
| 採購單價 | `unitPrice` · `numberField_lluk25gg` | POLine.unitPrice，保存下單時價格 |
| 已入庫數量 | `inboundQty` · `numberField_lns8yxjz` | POLine.received，累加已過賬 GRN |
| 產品規格 | `spec` · `textField_lluk25gc` | POLine.spec，訂單快照 |
| 單位 | `unit` · `textField_lluk25gf` | POLine.unit，訂單快照 |

## 倉儲實體與核帳規則

| 實體 | 最少欄位與關聯 |
| --- | --- |
| 庫存台賬 | 貨品編號、期初、本倉總庫存、鎖定量、可用量、安全庫存、更新時間。 |
| 分批收貨入庫 GRN | 唯一入庫單號、PO 與 PO 行、每批實收量、收貨人、時間、備註。 |
| 備料鎖庫與備齊確認 | MR／工單／備貨單、MR 行、每次鎖庫數、已確認量、階段或全量、施工範圍、確認人、時間、憑證號。 |
| 領料出庫 | 唯一單號、MR 行及工單、貨品、領料師傅、數量、倉管、時間。 |
| 現場餘料退庫 | 唯一單號、原領料及 MR 行、工單、退料師傅、數量、倉管、時間。 |
| 出入庫流水 | 單號、類型、貨品、帶正負號的庫存及鎖定變動、MR／工單、操作人、時間。備齊確認也留稽核記錄，庫存變動為零。 |

總庫存等於期初量加已過賬入庫、出庫及退庫的淨額。可用庫存等於總庫存減鎖定量。採購量取扣除可用量、同 MR 既有鎖庫及未到貨量後的缺口；同一貨品出現在多行時，依次分配可用量。領料上限為已確認而尚未領用且仍鎖定的量。退庫上限為該 MR 行及師傅累計已領減已退。退回可用庫存後不恢復原鎖庫。正式版以獨立交易及唯一單號保護重試，後續更正以有憑證的沖銷補記處理。原型以單一瀏覽器台賬及 Web Locks 序列化寫入，工單和備貨以相容欄位投影。

宜搭 MR 類型原值為 `Maintenance (M)`、`Project (P)`、`Internal Used (I)`。組合報價的工程需料歸 P，保養換料可獨立歸 M。宜搭日期欄依契約使用毫秒時間戳；EC 介面以香港時間顯示。橋接若保留，MR 行關聯供應商價格必須使用正確實例及 `formType: receipt`，申請人用釘釘 userId 陣列；`Quotation Ref` 採 `ourRef`，EC 報價 ID 另外保存。[宜搭欄位與選項契約](../../mr-bridge/src/fieldMap.js)

## 狀態及業務交接

| 狀態變更 | 觸發和可見結果 |
| --- | --- |
| 成交報價 → MR | 報價組標記中單後，以成交版本的物料明細建立一張 MR。同一成交報價重試只返回原單；保留對應報價、工單及備貨。無成交物料則維持原工單流程。 |
| 手工入口 → MR | 無報價、保固換料、倉管自主新增分別記錄來源。可關聯有效工單，獨立用料須填場地和原因。標書無報價 MR 沿用原入口，進入倉庫清單後可配對貨品。 |
| 待配對／待備料 → 供應處理 | 倉管將自訂名稱配對到貨品。足料直接鎖庫。缺料按未採購缺口建 PO，依供應商及貨品帶價。部分可用時仍能先鎖庫。 |
| PO 待入庫 → 部分／已入庫 | 每批登記 GRN，原子更新台賬、已入庫數量及流水，通知主管到貨。可再次鎖庫，未確認備料的階段維持待確認。 |
| 鎖庫 → 階段／全部備齊 | 階段確認要填指定物料數量和施工範圍。全量確認核對每項。候選確認後將模式、時間及憑證寫回工單和備貨單，分派中心顯示可安排的範圍。主管自行決定是否派工。 |
| 派工後 → 領料 → 餘料退庫 | 倉管選工單已派師傅，按已放行鎖庫量出庫。現場完工後可按原領用人退餘料，退庫回補庫存，保留出入流水。原有工單完工及財務流程照常。 |

11 月 30 日內部決定以採購確認本批到貨通知主管，由主管決定是否安排第一階段。材料未全齊時可以分批動工。C-04 仍需確認正式的可供人員、憑證及回寫。候選另外展示倉管在備料單確認階段和全部的提案，供比較；兩類通知分開。完工沿用已確認的現場提交口徑。[分批到貨與完工決定](../knowledge/decisions/DEC-20261130-普通维修分批到货与完工口径.md)

## 角色及權限

| 角色 | 查閱 | 建立及過賬 | 審批或派工界線 |
| --- | --- | --- | --- |
| 倉管 WAREHOUSE | 六個倉庫子頁，相關工單及備貨摘要 | 物料、供應商價格、MR、轉 PO、收貨、鎖庫、備齊、領退及流水 | 候選可確認備料。正式授權依 C-04、UPD-029；報價中單及財務不在此角色權限。 |
| 採購 PUR | 供應商、庫存、MR、PO 與採購收貨進度 | 維護價格、登記無報價或保固申料、轉 PO、確認實收 | 可登記收貨；備料及出庫由倉管處理，採購審批沿正式權限。 |
| 主管 SUPERVISOR（候選 TL） | 權限內工單、備貨、物料數量及階段憑證 | 派工、排程、查看到貨通知 | 決定是否安排階段施工；不可改台賬。CR 沿原區域權限查閱及派工。 |
| 報價組 QUOTE（候選 QUO） | 自己負責報價的關聯 MR | 中單時由系統建立 MR | 報價接受及版本維持原權限；不可過賬。 |
| 師傅 TECH（候選 MASTER） | 自己已派工單的備料、已領及已退量 | 提交現場記錄；一期由倉管登記代交接 | 不可修改庫存及價格。 |
| 管理員 ADMIN | 所有倉庫子頁與單據 | 可執行候選所有倉儲動作 | 正式版逐項授權並保留操作人。管理層 BOSS 可唯讀查閱。 |

## 待決與分期

| 決策 | 目前證據與正式驗收邊界 |
| --- | --- |
| Q-007 · CONFLICT | 採購及庫存的主資料源尚未定案。一期內置是候選架構，客戶選定後才切換正式主責。 |
| C-04 · PENDING | 已知可分批採購、到貨及施工。正式由誰按哪張單據確認可供施工、怎樣同步仍待香港客戶答覆。 |
| UPD-029／REQ-UPD-029 | 倉管自主新增 MR 的場景、必填依據及要否審批待香港客戶確認。候選以來源、申請人及場地追溯。 |

一期涵蓋單倉台賬、六頁工作區、基本權限、MR、採購、分批 GRN、階段確認、領退、流水及原工單銜接。二期評估掃碼槍、手機盤點、調整單審批、多倉調撥、供應商對帳及異常補回。成交後改料及撤銷、成本計價及正式審批由已決需求與客戶決策另行收口。

## 可合入 SYSTEM-REQUIREMENTS-V1 的需求及驗收草案

建議新增倉庫管理業務域，交叉引用 04-06 普通維修、04-09 材料與採購、04-12 系統介面。以下為草案 ID。優先級和正式驗收由評審決定。[SYSTEM-REQUIREMENTS-V1](../knowledge/04-requirements/SYSTEM-REQUIREMENTS-V1.json)

| 增量需求 | 驗收標準 |
| --- | --- |
| WH-01 角色、總覽及六子頁 | AC-WH-01 倉管切換後進總覽，四個 KPI 可進對應頁。六頁均可用且不顯示報價及結算管理。管理員可操作，採購、主管、報價和師傅依矩陣受限。 |
| WH-02 主資料及供應商價格 | AC-WH-02 新增唯一 SKU，按類型和低庫存篩選，查看單品流水。維護供應商與貨品價格後，缺料轉 PO 可帶入。拒收重複 SKU 及供應商／貨品價格。 |
| WH-03 MR 入口及去重 | AC-WH-03 成交版本含物料才建 MR。同報價重試不重複。手工、保固、倉管和標書來源可追溯。自訂品名須配對後才可採購及確認備齊。 |
| WH-04 缺口及鎖庫 | AC-WH-04 需求 6、可用 2 時，只可採購 4，另 2 可鎖定。以新台賬重算缺口以防重複下單。鎖庫後可用下降而總庫存不變。 |
| WH-05 分批收貨 | AC-WH-05 PO 4 分兩批各 2，狀態先部分、後已入庫，總庫存依次加 2，且流水有兩個 GRN。重複單號或超收時資料維持原狀。 |
| WH-06 階段及全部備齊 | AC-WH-06 首批只有部分到貨可先確認其適用施工範圍。工單、備貨與分派中心顯示一致，保留憑證且工單不自動派工；全部備料後可再次確認。正式驗收依 C-04。 |
| WH-07 領退與稽核 | AC-WH-07 領 6 後台賬和鎖定量均減 6，退 1 後台賬加 1。拒絕錯誤領退人、超領和超退，流水對應 MR、工單、人員和時間。 |
| WH-08 原流程回歸 | AC-WH-08 P 的成交版本及自動 MR、財務分拆、M、CM、標書、M+P、現場先修後補在候選回歸情境中可操作。客戶正式 UAT 另行執行。 |
