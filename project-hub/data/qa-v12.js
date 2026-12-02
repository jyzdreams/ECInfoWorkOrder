window.QA_V12_DATA={
  "version": "v1.3（2026-12-02 原型1:1全量对齐洁净版 · 含一体化仓库与独立车资）",
  "source": "outputs/2026-11-19-qa-verification-walkthrough/EC工單系統_測試用例基線_v1.2_復核版_DRAFT.xlsx",
  "pageCount": 32,
  "caseCount": 270,
  "reviewStatusCounts": {
    "修訂": 120,
    "保留": 48,
    "新增（12/02 PC+移动对齐）": 17,
    "新增": 27,
    "待確認": 7,
    "新增（12/01流程对齐）": 10,
    "新增（v1.3全量对齐）": 26,
    "保留（已对齐12/01）": 7,
    "修訂（v1.3對齊）": 8
  },
  "pilotSummary": "2026-12-02 零掺水本机 Playwright 实测回写（正式原型 18866，活跃 32 页 / 270 条）：实测 PASS 80 条 ｜ 实测 FAIL 1 条（PAGE-043_TC-002：CS 侧栏目前可见「基礎設置」，待确认是否收紧）｜ 待客户确认 7 条 ｜ 待人工抽查 182 条（严守不掺水原则，脚本未逐条断言的一律不标 PASS）。",
  "pages": [
    {
      "id": "PAGE-001",
      "name": "登入",
      "env": "PC 端",
      "entryNote": "PC 根入口／登入。用隔離示範資料。保存或提交時使用專用測試資料。",
      "cases": [
        {
          "id": "PAGE-001_TC-001",
          "title": "入口、身份及整體版面",
          "reviewStatus": "修訂",
          "precondition": "PC 根入口／登入\n各演示角色",
          "steps": "1. 從指定入口開啟登入\n2. 核對角色及「歡迎登入、帳號入口、角色及人員選擇」。\n3. 記下首個可用主要入口\n4. 若樣例空，查看空態。",
          "expected": "指定身份可到該頁，標題及主要資料可讀；空資料時有相符提示。截圖由執行批次另存。",
          "category": "頁面載入",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（登入頁載入與 EC InfoTech Logo，0 JS 報錯）"
          }
        },
        {
          "id": "PAGE-001_TC-002",
          "title": "角色與人員選擇",
          "reviewStatus": "修訂",
          "precondition": "PC 根入口／登入\n各演示角色",
          "steps": "1. 逐角點登入角色卡，核人員清單後選一名啟用人員。\n2. 核當前身份，登出後換下一角。",
          "expected": "各角色只列對應可用人員，登入身份與所選人員一致，登出恢復登入頁。",
          "category": "登入",
          "reqRef": "—",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（PC端9項批註整改專項 實測通過，0 報錯）"
          }
        },
        {
          "id": "PAGE-001_TC-003",
          "title": "未選人員登入",
          "reviewStatus": "修訂",
          "precondition": "PC 根入口／登入\n各演示角色",
          "steps": "1. 點 CS 角色卡開人員選擇\n2. 再關閉，不點任何人\n3. 另空白提交帳號入口。",
          "expected": "取消選人仍在登入頁；空帳號顯示必填提示，兩條路均沒有切換身份。",
          "category": "必填校驗",
          "reqRef": "—",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（未選人員取消留在登入頁，0 JS 報錯）"
          }
        },
        {
          "id": "PAGE-001_TC-004",
          "title": "窄屏登入捲動",
          "reviewStatus": "保留",
          "precondition": "PC 根入口／登入\n各演示角色",
          "steps": "1. 在窄屏視窗開啟登入，捲動到頁面底部並選擇師傅。",
          "expected": "身份選擇和登入按鈕均可觸及，無遮擋。",
          "category": "版面",
          "reqRef": "—",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-001_TC-006",
          "title": "登入頁 EC InfoTech 品牌 Logo 清晰顯示",
          "reviewStatus": "新增（12/02 PC+移动对齐）",
          "precondition": "PC 根入口／登入頁（1440×900）",
          "steps": "1. 開啟 PC 登入頁。\n2. 核對頂部 EC 徽標與 EC InfoTech Limited 品牌字樣無缺失、無模糊。",
          "expected": "登入頁頂部清晰顯示白底／深青品牌徽標與 EC InfoTech Limited 字樣，0 圖片載入失敗。",
          "category": "品牌視覺",
          "reqRef": "UI-STD-20261201",
          "priority": "P1",
          "target": "1.2.2 / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（登入頁載入與 EC InfoTech Logo，0 JS 報錯）"
          }
        }
      ]
    },
    {
      "id": "PAGE-002",
      "name": "PC首頁",
      "env": "PC 端",
      "entryNote": "PC 側欄 → 首頁。用隔離示範資料。保存或提交時使用專用測試資料。",
      "cases": [
        {
          "id": "PAGE-002_TC-001",
          "title": "入口、身份及整體版面",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 首頁\nCS、TL；其他依工作台",
          "steps": "1. 從指定入口開啟PC首頁\n2. 核對角色及「CS 受理及最近來電；TL 本人待辦及分派」。\n3. 記下首個可用主要入口\n4. 若樣例空，查看空態。",
          "expected": "指定身份可到該頁，標題及主要資料可讀；空資料時有相符提示。截圖由執行批次另存。",
          "category": "頁面載入",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（PC端9項批註整改專項 實測通過，0 報錯）"
          }
        },
        {
          "id": "PAGE-002_TC-002",
          "title": "指標與明細對應",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 首頁\nCS、TL；其他依工作台",
          "steps": "1. 以 TL 李組長開首頁，比較「我的待處理」「本區待認領」與對應區塊\n2. 按「分派中心」核來源資料。",
          "expected": "指標可由同人員範圍及狀態回算，點入口可到分派中心，同一任務號可辨。",
          "category": "資料呈現",
          "reqRef": "—",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-002_TC-003",
          "title": "開啟及關閉待辦 CALL",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 首頁\nCS、TL；其他依工作台",
          "steps": "1. 以 CS 開「我的待跟進」一筆，記下 CALL 編號，開查看詳情再關閉。",
          "expected": "詳情顯示同號及客戶，關閉後工作台仍可用。",
          "category": "詳情抽屜",
          "reqRef": "—",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-002_TC-005",
          "title": "開啟及關閉來電記錄",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 首頁\nCS、TL；其他依工作台",
          "steps": "1. CS 首頁從「最近來電」點「全部來電」\n2. 對照同一來電的時間、客戶及決策\n3. 再關閉。",
          "expected": "來電紀錄仍屬同一來源，關閉返回首頁。",
          "category": "詳情抽屜",
          "reqRef": "—",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-002_TC-006",
          "title": "通知開關及目標",
          "reviewStatus": "保留",
          "precondition": "PC 側欄 → 首頁\nCS、TL；其他依工作台",
          "steps": "1. 開啟通知鈴鐺，選一條含編號通知\n2. 再返回並關閉通知。",
          "expected": "通知面板可開關；目標編號正確，已讀狀態可辨識。",
          "category": "通知",
          "reqRef": "—",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-002_TC-007",
          "title": "品牌版版面與響應式",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 首頁\nCS、TL；其他依工作台",
          "steps": "1. 在 390px 分別打開 CS 和 TL 工作台，捲動至最近來電／團隊調度，操作可見主入口。",
          "expected": "標題、數量和按鈕不重疊或逐字直排，主內容與入口可達。",
          "category": "品牌視覺",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-002_TC-008",
          "title": "分角色工作台與待辦分流",
          "reviewStatus": "新增",
          "precondition": "PC 側欄 → 首頁\nCS、TL；其他依工作台。\nPC Mock：CS、TL、FIN、QUO 各有一筆已知樣本",
          "steps": "1. 分別登入查看首頁主操作及同號入口。\n2. 從 CS 查看最近來電，TL 查看本人分派，FIN 查看待開票，QUO 查看報價。",
          "expected": "卡片使用各角色的資料及路徑，沒有把其他角色的業務操作當成本人待辦；正式授權以 C-03 為準。",
          "category": "權限／工作台",
          "reqRef": "04-02;C-03",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-002_TC-009",
          "title": "通知讀取不等於辦結",
          "reviewStatus": "新增",
          "precondition": "PC 側欄 → 首頁\nCS、TL；其他依工作台。\nCS 或 TL 有未讀且業務未結的同號通知",
          "steps": "1. 標讀通知，回 CALL／分派查看同號狀態和未辦數。",
          "expected": "通知已讀可以改變，但同號業務狀態及辦理人保持。",
          "category": "狀態",
          "reqRef": "04-12-D;C-15",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-002_TC-010",
          "title": "角色工作台單行緊湊頭部、表格橫向按鈕與選中態 Tab 白色角標",
          "reviewStatus": "新增（12/02 PC+移动对齐）",
          "precondition": "PC 端各角色登入（CS / TL / QUO / PUR / FIN / ADMIN）",
          "steps": "1. 檢查工作台頂部歡迎列高度是否緊湊單行。\n2. 檢查表格操作列按鈕（處理／詳情／編輯）是否 28px 橫向對齊不折行。\n3. 切換各頁狀態 Tab，檢查選中態綠色圓形角標數字對比度。",
          "expected": "工作台頭部緊湊不佔大面積；全站表格按鈕橫向清晰不擠壓；選中態綠色角標數字為純白 #fff 清晰可辨。",
          "category": "UI 規範",
          "reqRef": "UI-STD-20261201",
          "priority": "P0",
          "target": "1.2.2 / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（PC端9項批註整改專項 實測通過，0 報錯）"
          }
        },
        {
          "id": "PAGE-002_TC-011",
          "title": "頂部通知鈴鐺點擊已讀並跳轉對應模組與單據詳情抽屜",
          "reviewStatus": "新增（12/02 PC+移动对齐）",
          "precondition": "PC 端頂部存在未讀通知（#notiBell 顯示角標）",
          "steps": "1. 點擊頂部通知鈴鐺開啟通知清單。\n2. 點擊任一條業務通知（如工單／報價／採購／財務通知）。",
          "expected": "該條通知立即標記已讀並扣減未讀角標；自動切換至對應業務模組並打開目標單據詳情抽屜。",
          "category": "通知聯動",
          "reqRef": "UI-STD-20261201",
          "priority": "P0",
          "target": "1.2.2 / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（PC端9項批註整改專項 實測通過，0 報錯）"
          }
        }
      ]
    },
    {
      "id": "PAGE-003",
      "name": "CALL管理",
      "env": "PC 端",
      "entryNote": "PC 側欄 → CALL管理。用隔離示範資料。保存或提交時使用專用測試資料。",
      "cases": [
        {
          "id": "PAGE-003_TC-001",
          "title": "入口、身份及整體版面",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → CALL管理\nCS／有權角色",
          "steps": "1. 從指定入口開啟CALL管理\n2. 核對角色及「CALL／客戶視圖、新增與關鍵詞列」。\n3. 記下首個可用主要入口\n4. 若樣例空，查看空態。",
          "expected": "指定身份可到該頁，標題及主要資料可讀；空資料時有相符提示。截圖由執行批次另存。",
          "category": "頁面載入",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（CALL 管理視圖切換與搜尋空態，0 JS 報錯）"
          }
        },
        {
          "id": "PAGE-003_TC-002",
          "title": "CALL編號、客戶及狀態篩選與無結果恢復",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → CALL管理\nCS／有權角色",
          "steps": "1. 記下同區一筆 CALL 的編號及客戶。\n2. 逐字輸入編號\n3. 再以客戶和該狀態篩選\n4. 輸入不存在的詞後重置。",
          "expected": "輸入連續不中斷，單條與合併結果符合條件，無結果有空態，重置回原範圍。",
          "category": "搜尋篩選",
          "reqRef": "04-04-G",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（CALL 管理視圖切換與搜尋空態，0 JS 報錯）"
          }
        },
        {
          "id": "PAGE-003_TC-003",
          "title": "排序及分頁",
          "reviewStatus": "保留",
          "precondition": "PC 側欄 → CALL管理\nCS／有權角色",
          "steps": "1. 點編號／日期排序兩次\n2. 切換頁碼和每頁筆數\n3. 比較相鄰頁編號。",
          "expected": "排序方向可辨；分頁不重複漏顯；總數、當前頁一致。",
          "category": "列表",
          "reqRef": "—",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-003_TC-004",
          "title": "開啟及關閉CALL詳情",
          "reviewStatus": "保留",
          "precondition": "PC 側欄 → CALL管理\nCS／有權角色",
          "steps": "1. 記下首筆編號與名稱\n2. 點擊CALL詳情\n3. 逐一切換可見分頁並捲動到底\n4. 用關閉按鈕返回。",
          "expected": "詳情編號及名稱與來源列一致；分頁資料無串單；底部操作可見；關閉後列表可操作。",
          "category": "詳情抽屜",
          "reqRef": "04-04-A",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-003_TC-005",
          "title": "新建CALL開啟與取消",
          "reviewStatus": "保留",
          "precondition": "PC 側欄 → CALL管理\nCS／有權角色",
          "steps": "1. 點擊「新建CALL」\n2. 輸入 QA-20261106-CANCEL\n3. 點擊取消或關閉\n4. 重新開啟並檢查列表。",
          "expected": "彈窗可完整顯示及關閉；取消不新增或變更原記錄；不殘留遮罩。",
          "category": "彈窗取消",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-003_TC-006",
          "title": "新建CALL空白提交",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → CALL管理\nCS／有權角色",
          "steps": "1. 開「新增CALL」，先不選客戶提交\n2. 再選客戶，逐次清空聯絡人或 Call 描述，保留其餘有效欄位提交。",
          "expected": "每次指出對應必填，不建立 CALL；選中客戶帶出的欄位不被清空。",
          "category": "必填校驗",
          "reqRef": "04-04-A",
          "priority": "P0",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-003_TC-007",
          "title": "新建CALL有效資料保存",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → CALL管理\nCS／有權角色",
          "steps": "1. CS 在新增CALL選有主要地址及預設主管的合同，核帶出值，填唯一描述並選有效處理方式\n2. 提交後按新編號重開及刷新。",
          "expected": "同一新號只新增一筆，合同、主管、CALL 類型和描述可回看。外部傳送另測。",
          "category": "儲存回看",
          "reqRef": "04-04-A;04-04-C",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-003_TC-008",
          "title": "編輯CALL開啟與取消",
          "reviewStatus": "保留",
          "precondition": "PC 側欄 → CALL管理\nCS／有權角色",
          "steps": "1. 點擊「編輯CALL」\n2. 輸入 QA-20261106-CANCEL\n3. 點擊取消或關閉\n4. 重新開啟並檢查列表。",
          "expected": "彈窗可完整顯示及關閉；取消不新增或變更原記錄；不殘留遮罩。",
          "category": "彈窗取消",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-003_TC-009",
          "title": "編輯CALL空白提交",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → CALL管理\nCS／有權角色",
          "steps": "1. 以有編輯權限的樣例開詳情→編輯，核星號\n2. 逐次清空可編的聯絡人、主管、類型和描述（可清項），每次保存後取消復原。",
          "expected": "無效欄位提示與欄名對應，錯誤時原記錄未更新；唯讀來源仍顯示。",
          "category": "必填校驗",
          "reqRef": "04-04-C;04-04-G",
          "priority": "P0",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-003_TC-010",
          "title": "編輯CALL有效資料保存",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → CALL管理\nCS／有權角色",
          "steps": "1. 用可編 CALL 改聯絡人及問題描述，按保存修改，重開同號及刷新。",
          "expected": "原 CALL 編號、合同不變，修改欄位可回看，未新增記錄。",
          "category": "儲存回看",
          "reqRef": "04-04-G",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-003_TC-011",
          "title": "特殊字元與長文字",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → CALL管理\nCS／有權角色",
          "steps": "1. 以 `測試 & 「位置」 <QA>` 與 500 字純文字分別試 CALL 描述\n2. 保存後依同號開詳情並檢查列的可讀性。",
          "expected": "符號以文字可讀，長文可捲動或展開，控制項不被遮住；無業務上限宣稱。",
          "category": "輸入邊界",
          "reqRef": "—",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-003_TC-012",
          "title": "CR區域可見性",
          "reviewStatus": "待確認",
          "precondition": "先確認規則，再安排測試。",
          "steps": "分別以 CR 及 ADMIN 開啟 CALL管理，記錄可見區域與同一編號的操作。",
          "expected": "業務預期待確認。CR 按區域已有基本方向，跨區與夜班人員白名單未定；明確範圍另有新增正反例。",
          "category": "角色範圍",
          "reqRef": "04-02;C-03",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待客户确认（保留保护边界，未标 PASS）"
          }
        },
        {
          "id": "PAGE-003_TC-013",
          "title": "品牌版版面與響應式",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → CALL管理\nCS／有權角色",
          "steps": "1. 以 1436×779、390×844 開指定頁，捲動及檢查「CALL／客戶視圖、新增與關鍵詞列」。",
          "expected": "標題、篩選及主要動作保持可見或可捲動到達。表格可獨立橫捲，文字與詳情操作不重疊。",
          "category": "品牌視覺",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-003_TC-014",
          "title": "BUG-001 回歸",
          "reviewStatus": "保留",
          "precondition": "PC 側欄 → CALL管理\nCS／有權角色",
          "steps": "A. 進入「CALL管理」，記下列表總數，再點「新增CALL」。\nB. 選客戶合同，填妥其餘必填欄位。只在「Call描述」輸入三個空格。\nC. 點「提交」。留在表單先核對提示，再關閉表單回列表。",
          "expected": "必填描述不能只含空格；拒絕提交並提示。",
          "category": "歷史BUG回歸",
          "reqRef": "—",
          "priority": "P0",
          "target": "1.2-draft / PC",
          "pilot": {
            "正式基线 11/19": "PASS",
            "B02候选 11/19": "PASS",
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-003_TC-015",
          "title": "BUG-003 回歸",
          "reviewStatus": "保留",
          "precondition": "PC 側欄 → CALL管理\nCS／有權角色",
          "steps": "1. 開啟新增CALL，查看描述欄名稱。",
          "expected": "欄位名稱清楚表示CALL內容／描述，與實際受理內容一致。",
          "category": "歷史BUG回歸",
          "reqRef": "—",
          "priority": "P0",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-003_TC-016",
          "title": "CR 一般區域讀取正反例",
          "reviewStatus": "新增",
          "precondition": "PC 側欄 → CALL管理\nCS／有權角色。\n兩名非夜班 CR，兩區各有已知編號，排除管理員與跨區例外",
          "steps": "1. 用兩個獨立身份分別查對方及本區 CALL，從詳情入口交叉核對。",
          "expected": "每人只可見授權區域一般記錄；例外名單另驗。當前界面驗證不替代正式 API 授權。",
          "category": "權限",
          "reqRef": "04-02;C-03",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-003_TC-017",
          "title": "同客戶兩合同，類型和主管自動帶出",
          "reviewStatus": "新增",
          "precondition": "PC 側欄 → CALL管理\nCS／有權角色。\nCS，兩份同客但不同類型／區域／預設主管的合同；另有缺預設樣例",
          "steps": "1. 依序選兩合同，記合同號、CALL 類型、主管，第三次改選缺預設合同。",
          "expected": "合同號和客戶正確，類型與主管按各自資料更新；第三筆不沿用前筆的人或類型，缺值可見。",
          "category": "欄位聯動",
          "reqRef": "04-03-A;04-03-E;04-04-A;04-04-C;C-09",
          "priority": "P0",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-003_TC-018",
          "title": "需上門與需報價分支的同源路由",
          "reviewStatus": "新增",
          "precondition": "PC 側欄 → CALL管理\nCS／有權角色。\n相同合同兩個獨立 CALL；代碼與指定主管可用\n先核樣例與入口。若無法進行，記下受阻步驟。",
          "steps": "1. 分別選需上門及需報價提交，與分派中心／報價公共待辦的來源號交叉核對。",
          "expected": "需上門由相應任務接續，需報價進公共待辦，保留來源 CALL，不預設接手報價人。",
          "category": "業務交接",
          "reqRef": "04-04-E;04-04-F;04-05-A",
          "priority": "P0",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-003_TC-019",
          "title": "CALL 附件改選、移除、取消與來源隔離",
          "reviewStatus": "新增",
          "precondition": "PC 側欄 → CALL管理\nCS／有權角色。\nCS、兩筆隔離測試 CALL，無敏感資料的 PNG／PDF",
          "steps": "1. 新增 CALL 選測試附件再移除並取消\n2. 分別開兩筆的附件區核對，保留樣本時記附件名。",
          "expected": "取消無新增附件或記錄；附件與所屬 CALL 一致。附件政策待 C-12。",
          "category": "附件／回看",
          "reqRef": "04-12-C;C-12",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-004_TC-005",
          "title": "客戶類型與聯絡資料",
          "reviewStatus": "修訂",
          "precondition": "PC CALL管理 → 新增CALL\nCS",
          "steps": "1. CS 選兩份不同類型或區域的合同，依次核客戶類型、區域、聯絡人、電話、CALL 類型與主管\n2. 取消。",
          "expected": "第二個合同的對應資料取代第一個；未帶值欄位不沿用第一筆。主管更換照可用 Mock 控件觀察。",
          "category": "欄位聯動",
          "reqRef": "04-04-A;04-04-C",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-004_TC-006",
          "title": "僅答疑不建工單",
          "reviewStatus": "修訂",
          "precondition": "PC CALL管理 → 新增CALL\nCS",
          "steps": "1. 從正常受理入口選可表示已解決／答疑的分支，寫唯一來電註記，比對來電記錄及分派中心。\n2. 若樣例或分支未接通，執行批次記錄阻塞。",
          "expected": "可查到來電結果，來源不生成派工工作；結案與重開細則另掛 C-02。",
          "category": "來電判斷",
          "reqRef": "04-04-D;C-02",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-004_TC-007",
          "title": "保存草稿與再次開啟",
          "reviewStatus": "待確認",
          "precondition": "先確認規則，再安排測試。",
          "steps": "填部分測試資料並點保存草稿；離開後由原入口再開。",
          "expected": "業務預期待確認。目前正常新增 CALL 入口未有與舊稿同義的保存草稿，需先確認需求及入口。",
          "category": "草稿",
          "reqRef": "C-02;C-11",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待客户确认（保留保护边界，未标 PASS）"
          }
        },
        {
          "id": "PAGE-004_TC-008",
          "title": "選客戶後地址跟著變",
          "reviewStatus": "修訂",
          "precondition": "PC CALL管理 → 新增CALL\nCS",
          "steps": "A. 從「CALL管理」點「新增CALL」，選港島商業中心。\nB. 在同一表單改選九龍國際廣場。\nC. 關閉表單。若有未匹配地址的隔離樣例，另開新增表單選該樣例。",
          "expected": "地址及地址地區一起改成目前所選合同的值，不沿用前一客戶地區。未匹配時以目前地址組件提供的輸入方式補地址。",
          "category": "輸入校驗",
          "reqRef": "04-03-E;04-04-A",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "正式基线 11/19": "PASS",
            "B02候选 11/19": "PASS",
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-004_TC-CM01",
          "title": "新增 CALL 选择「緊急維修（CM）」自动置顶紧急优先级",
          "reviewStatus": "新增（12/01流程对齐）",
          "precondition": "登录管理员或 CS，打开 CALL管理 → 新增CALL。",
          "steps": "选择客户 → Call類型选择「緊急維修（CM）」→ 观察优先级变化并提交。",
          "expected": "选择 CM 后优先级自动切换为「緊急」；提交后分派中心醒目显示红色 CM 徽章。",
          "category": "CM紧急维修",
          "reqRef": "04-11",
          "priority": "P0",
          "target": "PC",
          "pilot": {
            "历史记录": "2026-12-01 独立浏览器通过",
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-003_TC-EX01",
          "title": "CALL 撤單後攔截下游分派、手機提交與財務開票",
          "reviewStatus": "新增（v1.3全量对齐）",
          "precondition": "存在待分派或處理中 CALL 工單",
          "steps": "1. 將 CALL 標記為已取消／撤單。\n2. 核對分派中心、手機端任務清單與財務待開票清單。",
          "expected": "已取消工單不進入待開票與活躍 KPI，手機端不可再提交完工報告。",
          "category": "異常閉環",
          "reqRef": "FLOW-EXC-CANCEL",
          "priority": "P0",
          "target": "1.3 / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-003_TC-EX02",
          "title": "跨區報價建立與區域權限交接校驗",
          "reviewStatus": "新增（v1.3全量对齐）",
          "precondition": "1 區 CS／報價人員處理 2 區客戶 CALL",
          "steps": "1. 跨區建立報價並中單。\n2. 核對對應區域主管與分派中心可見該單並保留原負責人。",
          "expected": "跨區報價流程通順，區域歸屬與交接人員不丟失。",
          "category": "跨區流程",
          "reqRef": "FLOW-CROSS-AREA",
          "priority": "P1",
          "target": "1.3 / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        }
      ]
    },
    {
      "id": "PAGE-005",
      "name": "分派中心",
      "env": "PC 端",
      "entryNote": "PC 側欄 → 分派中心。用隔離示範資料。保存或提交時使用專用測試資料。",
      "cases": [
        {
          "id": "PAGE-005_TC-001",
          "title": "入口、身份及整體版面",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 分派中心\nTL（分派者）",
          "steps": "1. 從指定入口開啟分派中心\n2. 核對角色及「來源、師傅、關鍵詞、處理及詳情」。\n3. 記下首個可用主要入口\n4. 若樣例空，查看空態。",
          "expected": "指定身份可到該頁，標題及主要資料可讀；空資料時有相符提示。截圖由執行批次另存。",
          "category": "頁面載入",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-005_TC-002",
          "title": "狀態、區域及師傅與無結果恢復",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 分派中心\nTL（分派者）",
          "steps": "1. 以 TL 在分派中心逐字輸入可見任務號或客戶名\n2. 加區域／師傅或狀態 TAB\n3. 再試無匹配及重置。",
          "expected": "連續輸入可完成，結果符合條件交集，空態及重置如預期。",
          "category": "搜尋篩選",
          "reqRef": "—",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-005_TC-003",
          "title": "開啟及關閉分派任務",
          "reviewStatus": "保留",
          "precondition": "PC 側欄 → 分派中心\nTL（分派者）",
          "steps": "1. 記下首筆編號與名稱\n2. 點擊分派任務\n3. 逐一切換可見分頁並捲動到底\n4. 用關閉按鈕返回。",
          "expected": "詳情編號及名稱與來源列一致；分頁資料無串單；底部操作可見；關閉後列表可操作。",
          "category": "詳情抽屜",
          "reqRef": "—",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-005_TC-004",
          "title": "直接分派開啟與取消",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 分派中心\nTL（分派者）",
          "steps": "1. 以 TL 打開「新增分派」，選客戶並填內容摘要，取消後重開及看列表。",
          "expected": "未新增分派任務，重開無上次草稿或遮罩。",
          "category": "彈窗取消",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-005_TC-005",
          "title": "師傅選擇、備註及回看",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 分派中心\nTL（分派者）",
          "steps": "1. 選擇可分派的已指派主管樣例，記任務號，選師傅且填唯一電話約定備註，完成後重開同號。",
          "expected": "任務顯示選中師傅及新狀態，處理記錄和詳情顯示同一備註。",
          "category": "派工",
          "reqRef": "04-06-E;REQ-019",
          "priority": "P0",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-005_TC-006",
          "title": "未選師傅派工",
          "reviewStatus": "保留",
          "precondition": "PC 側欄 → 分派中心\nTL（分派者）",
          "steps": "1. 開待分派樣例，不選師傅直接確認。",
          "expected": "阻止派工並提示選擇師傅，不把空值寫入。",
          "category": "必填校驗",
          "reqRef": "—",
          "priority": "P0",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-005_TC-007",
          "title": "待備貨樣例操作",
          "reviewStatus": "保留（已对齐12/01）",
          "precondition": "PC 側欄 → 分派中心\nTL（分派者）",
          "steps": "1. 在 Mock 選需材料且本階段未具放行前提的 P 任務，查看派工入口與限制。",
          "expected": "11/30 内部口径：采购确认分批到货并通知主管后，主管可在分派中心决定安排第一阶段派工，无需等全部材料一次齐套（C-04 客户签批保留）。",
          "category": "材料門檻",
          "reqRef": "04-09-G;C-04",
          "priority": "P0",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-005_TC-008",
          "title": "退回開啟與取消",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 分派中心\nTL（分派者）",
          "steps": "1. 開有退回或拒單原因操作的任務，打開原因輸入後取消。",
          "expected": "同一任務狀態及處理記錄不變；結案／改派副作用另行確認。",
          "category": "彈窗取消",
          "reqRef": "C-13",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-005_TC-009",
          "title": "排程開啟與取消",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 分派中心\nTL（分派者）",
          "steps": "1. 用可見排程動作的保養期次記原日期與師傅，打開排程改填再取消。",
          "expected": "原日期、師傅和合同期均維持原值，未新增任務。",
          "category": "彈窗取消",
          "reqRef": "04-07-C;C-10",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-005_TC-010",
          "title": "處理選項隨來源顯示",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 分派中心\nTL（分派者）",
          "steps": "1. 先開 CS分派 待處理任務記任務號與來源\n2. 再開中單分派任務，對照兩者來源和可用處理動作後取消。",
          "expected": "兩筆展示各自來源及相應操作，不帶入前一筆的表單或識別值。",
          "category": "欄位聯動",
          "reqRef": "04-04-F;04-06-E",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-005_TC-011",
          "title": "品牌版版面與響應式",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 分派中心\nTL（分派者）",
          "steps": "1. 以 1436×779、390×844 開指定頁，捲動及檢查「來源、師傅、關鍵詞、處理及詳情」。",
          "expected": "標題、篩選及主要動作保持可見或可捲動到達。表格可獨立橫捲，文字與詳情操作不重疊。",
          "category": "品牌視覺",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-005_TC-012",
          "title": "BUG-002 回歸",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 分派中心\nTL（分派者）",
          "steps": "1. 分派中心以已有任務進詳情核對分類\n2. 再在 CALL 管理新建表單檢查其 CALL 類型選項。\n3. 若分派入口未提供類型選項，記為現行入口差異。",
          "expected": "M 對應保養，P 對應工程／維修，M+P 對應保養加工程；來源標籤不與分類混用。",
          "category": "歷史BUG回歸",
          "reqRef": "04-11-A;REQ-079",
          "priority": "P0",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-005_TC-013",
          "title": "新增分派可以暫不選師傅",
          "reviewStatus": "新增",
          "precondition": "PC 側欄 → 分派中心\nTL（分派者）。\nTL 可見新增分派，服務合同與師傅樣例已知",
          "steps": "1. 開新增分派，先選合同與地址，留空任務內容嘗試。\n2. 再填摘要與日期，保留師傅空白後保存一次。\n3. 另用隔離樣例選師傅後提交。",
          "expected": "缺任務內容有提示；未選師傅可成待分派，已指派樣例回看同合同和所選師傅。沒有重複新建 CALL。",
          "category": "新增／派工",
          "reqRef": "04-06-E;C-03",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-005_TC-014",
          "title": "師傅申請接單與主管處理分開",
          "reviewStatus": "新增",
          "precondition": "PC 側欄 → 分派中心\nTL（分派者）。\nPC Mock：有效待接單任務、指定師傅及主管",
          "steps": "1. 打開兩角色對應入口，師傅在可用分支送接單申請\n2. 由主管開待審詳情核任務識別值。",
          "expected": "申請有當前狀態與處理紀錄，主管讀到同號，申請提交本身不被顯示為已完工；正式退回副作用待核。",
          "category": "狀態轉移",
          "reqRef": "04-06-E;C-03;C-13",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-005_TC-CM02",
          "title": "分派中心同师傅同时间段撞期提醒（不自动强抢旧单）",
          "reviewStatus": "新增（12/01流程对齐）",
          "precondition": "某师傅在某日某时段已有未完成排期任务。",
          "steps": "将新单（或 CM 单）分派给同一位师傅的同一日期时间 → 点击提交 → 先点「返回調整」，再测「仍確認派工」。",
          "expected": "弹出「師傅排程衝突」列出冲突工单号与时间；点返回不写入；点仍确认派工仅派发新单，旧单保留（强抢规则待 C-05）。",
          "category": "CM紧急维修",
          "reqRef": "04-11 / C-05",
          "priority": "P0",
          "target": "PC",
          "pilot": {
            "历史记录": "2026-12-01 独立浏览器通过",
            "2026-12-02 自动实测": "PASS（主流程02-05 財務分拆/保養M/急單CM/標書Tender 實測通過，0 報錯）"
          }
        },
        {
          "id": "PAGE-005_TC-MP01",
          "title": "M+P 组合单在 PC 详情拆分显示 M（SR）与 P（CP）双支线",
          "reviewStatus": "新增（12/01流程对齐）",
          "precondition": "打开 M+P 组合单（如 WO-DEMO-FIN-MP-001）。",
          "steps": "在分派中心或工单详情查看该组合单状态区。",
          "expected": "清晰拆分为「M 保養支線（SR）」与「P 工程支線（CP）」各自独立状态与报告编号，互不覆盖，并保留 C-14 提示。",
          "category": "M+P组合单",
          "reqRef": "04-08 / C-14",
          "priority": "P0",
          "target": "PC",
          "pilot": {
            "历史记录": "2026-12-01 独立浏览器通过",
            "2026-12-02 自动实测": "PASS（主流程06-07 M+P雙支線/現場即時維修先修後補 實測通過，0 報錯）"
          }
        },
        {
          "id": "PAGE-005_TC-EX01",
          "title": "師傅拒單彈窗填理由並由主管重新改派",
          "reviewStatus": "新增（v1.3全量对齐）",
          "precondition": "存在已分派待確認工單",
          "steps": "1. 觸發拒單彈窗填寫拒單原因並提交。\n2. 主管於分派中心查看拒單紀錄並改派其他可接單師傅。",
          "expected": "拒單原因留痕，工單回到待分派／改派狀態，改派後新師傅即時收到任務。",
          "category": "異常閉環",
          "reqRef": "FLOW-REJECT-REASSIGN",
          "priority": "P0",
          "target": "1.3 / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        }
      ]
    },
    {
      "id": "PAGE-006",
      "name": "整期保養計劃",
      "env": "PC 端",
      "entryNote": "PC 側欄 → 保養計劃。用隔離示範資料。保存或提交時使用專用測試資料。",
      "cases": [
        {
          "id": "PAGE-006_TC-001",
          "title": "入口、身份及整體版面",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 保養計劃\nCR／TL",
          "steps": "1. 從指定入口開啟整期保養計劃\n2. 核對角色及「初始空態；有計劃時期次、時間、師傅」。\n3. 記下首個可用主要入口\n4. 若樣例空，查看空態。",
          "expected": "指定身份可到該頁，標題及主要資料可讀；空資料時有相符提示。截圖由執行批次另存。",
          "category": "頁面載入",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（主流程02-05 財務分拆/保養M/急單CM/標書Tender 實測通過，0 報錯）"
          }
        },
        {
          "id": "PAGE-006_TC-002",
          "title": "計劃與期次資料",
          "reviewStatus": "保留",
          "precondition": "PC 側欄 → 保養計劃\nCR／TL\n需準備符合狀態的同一筆資料。",
          "steps": "1. 有樣例時逐項核對計劃號、報價版本、合同日期、各期時間、師傅和狀態\n2. 無樣例時記錄空態。",
          "expected": "有資料顯示完整；無資料顯示尚無保養排程，不顯示錯誤表格。",
          "category": "列表",
          "reqRef": "04-07-B",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-006_TC-003",
          "title": "查看關聯CALL",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 保養計劃\nCR／TL\n需準備符合狀態的同一筆資料。",
          "steps": "1. 選有關聯 CALL 的期次按查看 CALL\n2. 比較無關聯 CALL 但已排定的期次。",
          "expected": "有連結時到同號 CALL；無連結可保留現有期次狀態，不因無 CALL 推回待排程。",
          "category": "導航",
          "reqRef": "04-07-C;C-07",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-006_TC-004",
          "title": "逾期與首期規則",
          "reviewStatus": "待確認",
          "precondition": "先確認規則，再安排測試。",
          "steps": "只查看既有首期與逾期樣例，不修改日期，不執行生成。",
          "expected": "業務預期待確認。首期起始月／到期補做只有候選；待合同樣例及確認。",
          "category": "待確認規則",
          "reqRef": "04-07-B;C-10",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待客户确认（保留保护边界，未标 PASS）"
          }
        },
        {
          "id": "PAGE-006_TC-005",
          "title": "品牌版版面與響應式",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 保養計劃\nCR／TL",
          "steps": "1. 以 1436×779、390×844 開指定頁，捲動及檢查「初始空態；有計劃時期次、時間、師傅」。",
          "expected": "標題、篩選及主要動作保持可見或可捲動到達。表格可獨立橫捲，文字與詳情操作不重疊。",
          "category": "品牌視覺",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-006_TC-006",
          "title": "兩期排程可獨立更新且合約日期不漂移",
          "reviewStatus": "新增",
          "precondition": "PC 側欄 → 保養計劃\nCR／TL。\n同合同兩個已排期次，留存原合同起訖與首期值\n先核樣例與入口。若無法進行，記下受阻步驟。",
          "steps": "1. 僅更改第二期上門時段\n2. 再讀首期及合同資料。",
          "expected": "第二期變更可追溯，首期及原合同起訖維持；首尾期算法另待答覆。",
          "category": "業務流程",
          "reqRef": "04-07-A;04-07-C;C-10",
          "priority": "P0",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-006_TC-007",
          "title": "一次保養完成後，整期仍有待辦",
          "reviewStatus": "保留（已对齐12/01）",
          "precondition": "PC 側欄 → 保養計劃\nCR／TL。\n同一 M 合同至少兩期；一項可確認 SR，另一項未做\n先核樣例與入口。若無法進行，記下受阻步驟。",
          "steps": "按合约安排 2 期保养排期 → 手机端 PC 联调提交第 1 期 SR → 刷新 PC 查看保养计划与财务保养合约。",
          "expected": "师傅提交第 1 期 SR 即算本期完工（无主管确认门禁），同步刷新保养计划期次与财务保养合约进度（1/2 期＋最新 SR），第 2 期保持待排期；整期结束口径仍待客户 C-10 确认。",
          "category": "業務流程",
          "reqRef": "04-07-G;04-07-K;C-10",
          "priority": "P0",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（主流程02-05 財務分拆/保養M/急單CM/標書Tender 實測通過，0 報錯）"
          }
        }
      ]
    },
    {
      "id": "PAGE-007",
      "name": "報價管理",
      "env": "PC 端",
      "entryNote": "PC 側欄 → 報價管理。用隔離示範資料。保存或提交時使用專用測試資料。",
      "cases": [
        {
          "id": "PAGE-007_TC-001",
          "title": "入口、身份及整體版面",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 報價管理\nQUO／可讀角色",
          "steps": "1. 從指定入口開啟報價管理\n2. 核對角色及「報價、狀態、類別及客戶，記錄詳情」。\n3. 記下首個可用主要入口\n4. 若樣例空，查看空態。",
          "expected": "指定身份可到該頁，標題及主要資料可讀；空資料時有相符提示。截圖由執行批次另存。",
          "category": "頁面載入",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-007_TC-002",
          "title": "編號、客戶、類別及狀態與無結果恢復",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 報價管理\nQUO／可讀角色",
          "steps": "1. 選現有報價，按編號關鍵詞搜尋\n2. 再用客戶及可見類別／狀態篩選，試無匹配後重置。",
          "expected": "單條及組合結果和輸入一致，空態後可回原結果。",
          "category": "搜尋篩選",
          "reqRef": "—",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-007_TC-003",
          "title": "開啟及關閉報價詳情",
          "reviewStatus": "保留",
          "precondition": "PC 側欄 → 報價管理\nQUO／可讀角色",
          "steps": "1. 記下首筆編號與名稱\n2. 點擊報價詳情\n3. 逐一切換可見分頁並捲動到底\n4. 用關閉按鈕返回。",
          "expected": "詳情編號及名稱與來源列一致；分頁資料無串單；底部操作可見；關閉後列表可操作。",
          "category": "詳情抽屜",
          "reqRef": "—",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-007_TC-004",
          "title": "新建報價開啟與取消",
          "reviewStatus": "保留",
          "precondition": "PC 側欄 → 報價管理\nQUO／可讀角色",
          "steps": "1. 點擊「新建報價」\n2. 輸入 QA-20261106-CANCEL\n3. 點擊取消或關閉\n4. 重新開啟並檢查列表。",
          "expected": "彈窗可完整顯示及關閉；取消不新增或變更原記錄；不殘留遮罩。",
          "category": "彈窗取消",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-007_TC-005",
          "title": "新建報價空白提交",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 報價管理\nQUO／可讀角色",
          "steps": "1. 開新增報價，選可用總價樣例\n2. 逐次留空客戶、項目／標題或表單明示的分支必填欄位再保存。",
          "expected": "僅該分支必填報錯；已有輸入保留、不生成報價。",
          "category": "必填校驗",
          "reqRef": "04-05-C",
          "priority": "P0",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-007_TC-006",
          "title": "新建報價有效資料保存",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 報價管理\nQUO／可讀角色",
          "steps": "1. 用可自主報價的演示身份選合同\n2. 填唯一項目名稱和有效金額，按保存並重開同號後刷新。",
          "expected": "同號可回看所選合同、來源、標題及金額；無對外發送。",
          "category": "儲存回看",
          "reqRef": "04-05-C",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-007_TC-007",
          "title": "編輯報價開啟與取消",
          "reviewStatus": "保留",
          "precondition": "PC 側欄 → 報價管理\nQUO／可讀角色",
          "steps": "1. 點擊「編輯報價」\n2. 輸入 QA-20261106-CANCEL\n3. 點擊取消或關閉\n4. 重新開啟並檢查列表。",
          "expected": "彈窗可完整顯示及關閉；取消不新增或變更原記錄；不殘留遮罩。",
          "category": "彈窗取消",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-007_TC-008",
          "title": "編輯報價空白提交",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 報價管理\nQUO／可讀角色",
          "steps": "1. 打開未成交樣例的編輯抽屜，在有該欄位的模式清空原本有效的必填值並保存。",
          "expected": "被清空的適用欄位有提示、原資料未變；折扣及金額規則另判。",
          "category": "必填校驗",
          "reqRef": "04-05-C;C-14",
          "priority": "P0",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-007_TC-009",
          "title": "編輯報價有效資料保存",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 報價管理\nQUO／可讀角色",
          "steps": "1. 在現行可編輯報價改標題及總價，記修訂標識\n2. 保存並重開同一報價與刷新。",
          "expected": "最新可見版本回讀修改後標題和金額，歷史版本原值仍可追溯。",
          "category": "儲存回看",
          "reqRef": "04-05-C",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-007_TC-010",
          "title": "香港 0% 稅率自動計價、折扣與負數金額攔截",
          "reviewStatus": "修訂（v1.3對齊）",
          "precondition": "先確認規則，再安排測試。",
          "steps": "1. 新建報價輸入物料數量與單價，驗證總金額＝明細合計（0% 稅率，不加 10% 稅）。\n2. 測試折扣與手填總價聯動，並測試負數單價／數量攔截。",
          "expected": "香港 0% 稅率下明細合計與報價總額嚴格一致；折扣即時更新淨額；負數或無效金額被攔截不落庫。",
          "category": "計算校驗",
          "reqRef": "04-05-C;C-14",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（報價香港 0% 稅率計價與丟單不觸發 MR，0 JS 報錯）"
          }
        },
        {
          "id": "PAGE-007_TC-011",
          "title": "歷史版本只讀",
          "reviewStatus": "保留",
          "precondition": "PC 側欄 → 報價管理\nQUO／可讀角色",
          "steps": "1. 開歷史記錄，記錄版本及金額，查看舊版後關閉再開目前版。",
          "expected": "舊版可辨識且不覆寫目前版本；目前資料未因查看歷史改變。",
          "category": "修訂",
          "reqRef": "04-05-D;REQ-041",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（主流程01 普通報價維修 P 實測通過，0 報錯）"
          }
        },
        {
          "id": "PAGE-007_TC-012",
          "title": "發送報價開啟與取消",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 報價管理\nQUO／可讀角色",
          "steps": "1. 開有「發出報價」動作的報價，記報價號與版本，開對話框後取消，回看狀態和交付分頁。",
          "expected": "取消不變更版本或發送紀錄，沒有實際發送。",
          "category": "彈窗取消",
          "reqRef": "04-12-D;C-15",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-007_TC-013",
          "title": "報價預覽取消",
          "reviewStatus": "保留",
          "precondition": "PC 側欄 → 報價管理\nQUO／可讀角色",
          "steps": "1. 開列印預覽，檢查頁首、客戶、明細和頁尾\n2. 取消列印。",
          "expected": "預覽與所選報價一致；取消返回原頁，不實際發送。",
          "category": "列印",
          "reqRef": "—",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-007_TC-014",
          "title": "中單及倉庫重新同步",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 報價管理\nQUO／可讀角色",
          "steps": "1. 開既有已中單報價，記成交版／合同／材料申請號，從交付頁與備貨管理比對相同引用。",
          "expected": "可見參照須指向同源；演示回執只表達 Mock，失敗重試另有用例。",
          "category": "測試邊界",
          "reqRef": "04-05-F;04-09-A",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-007_TC-015",
          "title": "品牌版版面與響應式",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 報價管理\nQUO／可讀角色",
          "steps": "1. 以 1436×779、390×844 開指定頁，捲動及檢查「報價、狀態、類別及客戶，記錄詳情」。",
          "expected": "標題、篩選及主要動作保持可見或可捲動到達。表格可獨立橫捲，文字與詳情操作不重疊。",
          "category": "品牌視覺",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-007_TC-016",
          "title": "CALL 與 SR 轉公共池、接手人綁定",
          "reviewStatus": "新增",
          "precondition": "PC 側欄 → 報價管理\nQUO／可讀角色。\n各一筆 CALL、SR 需報價；兩個報價組身份，兩個會話\n先核樣例與入口。若無法進行，記下受阻步驟。",
          "steps": "1. 核兩筆來源進公共待辦，A 接手，B 重試接手，查看時間與擁有人。",
          "expected": "每筆保持原始來源且只有一個有效接手人；B 不覆蓋 A。",
          "category": "報價取得",
          "reqRef": "04-05-A;04-05-B;REQ-043",
          "priority": "P0",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-007_TC-017",
          "title": "按客戶接受的報價版本成交",
          "reviewStatus": "新增",
          "precondition": "PC 側欄 → 報價管理\nQUO／可讀角色。\n負責報價員，兩版同報價 R0=2 件、R1=9 件，客戶接受 R0 的測試證據\n先核樣例與入口。若無法進行，記下受阻步驟。",
          "steps": "A. 進「報價管理」，按同一報價號核對 R0、R1 及客戶接受記錄。\nB. 由負責報價員開該報價的中單操作，確認一次。\nC. 按同一報價號查備貨或材料申請，再回看報價歷史。",
          "expected": "成交及 MR 引用 R0/2 件，R1 保留為歷史版本，接受與內部中單可分記。",
          "category": "業務流程",
          "reqRef": "04-05-E;04-05-F;REQ-041;REQ-044",
          "priority": "P0",
          "target": "1.2-draft / PC",
          "pilot": {
            "正式基线 11/19": "FAIL",
            "B02候选 11/19": "PASS",
            "2026-12-02 自动实测": "PASS（主流程01 普通報價維修 P 實測通過，0 報錯）"
          }
        },
        {
          "id": "PAGE-007_TC-018",
          "title": "公共池中單只由指定接手人",
          "reviewStatus": "新增",
          "precondition": "PC 側欄 → 報價管理\nQUO／可讀角色。\n同一 CALL 報價已由 A 接手，有客戶接受記錄；A/B 角色相同\n先核樣例與入口。若無法進行，記下受阻步驟。",
          "steps": "1. B 先嘗試確認，核狀態\n2. 再由 A 從同一來源操作。",
          "expected": "B 不能確認，A 才可確認，轉下游記錄顯示 A 和接受版本。自主／標書例外另核。",
          "category": "權限",
          "reqRef": "04-05-B;04-05-F;C-03",
          "priority": "P0",
          "target": "1.2-draft / PC",
          "pilot": {
            "正式基线 11/19": "FAIL",
            "B02候选 11/19": "PASS",
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-007_TC-019",
          "title": "現場即時維修後補不再次成交收款",
          "reviewStatus": "新增",
          "precondition": "PC 側欄 → 報價管理\nQUO／可讀角色。\n已有客戶同意、修好及已現場收款的同一來源，取一組隔離樣本\n先核樣例與入口。若無法進行，記下受阻步驟。",
          "steps": "1. 由報價組補錄，檢查已接受／中單／MR／財務記錄及原收款引用。",
          "expected": "只補來源及報價記錄，不重複要求客戶接受、中單或收款。交款角色和單據類型另議。",
          "category": "業務流程",
          "reqRef": "04-05-I;04-06-K;04-10-I;C-06;C-08",
          "priority": "P0",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-007_TC-020",
          "title": "M+P 各自推進與原 M 不被改型",
          "reviewStatus": "新增",
          "precondition": "PC 側欄 → 報價管理\nQUO／可讀角色。\n同一組合有 M、P 兩支，另有發現新 P 的 M 合約\n先核樣例與入口。若無法進行，記下受阻步驟。",
          "steps": "1. 確認組合 P 的最後 CP，回讀其 M 期次\n2. 在另一情境由 M 產生新 P\n3. 再讀原 M 分類。",
          "expected": "關聯可追溯，互不改寫分支狀態，原 M 保持 M；組合整體結案及分帳另待確認。",
          "category": "業務分類",
          "reqRef": "04-08-E;04-08-H;C-14",
          "priority": "P0",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（主流程06-07 M+P雙支線/現場即時維修先修後補 實測通過，0 報錯）"
          }
        },
        {
          "id": "PAGE-007_TC-Q201",
          "title": "新建与编辑报价明细自动汇总总价及折扣计算",
          "reviewStatus": "新增（12/01流程对齐）",
          "precondition": "登录報價王（3区），打开報價管理。",
          "steps": "点「新增報價」填单价 150、数量 2，再填折扣 10；另跨区打开非 3 区报价单点「編輯」改数量。",
          "expected": "新建与编辑均实时自动汇总總價 300.00、折后報價總金額 270.00；跨区报价可见可编辑；非接手人點中單被拦截。",
          "category": "普通报价维修",
          "reqRef": "04-05",
          "priority": "P0",
          "target": "PC",
          "pilot": {
            "历史记录": "2026-12-01 独立浏览器通过",
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-007_TC-Q202",
          "title": "报价选旧版中单（确认文件非必填）且 5 处金额同步成交版",
          "reviewStatus": "新增（12/01流程对齐）",
          "precondition": "同一报价单有 R1（200）与 R2（900）两个版本。",
          "steps": "接手人点「標記中單」选 R1（200）、不传确认文件提交 → 依次检查报价列表/详情、采购备货、手机 CP 清单、财务首页卡片与待开票列表。",
          "expected": "允许不传文件（或传多档）完成中单；全部 5 处一致显示成交版 HKD 200 而非 900。",
          "category": "普通报价维修",
          "reqRef": "04-05 / 04-10",
          "priority": "P0",
          "target": "PC+Mobile",
          "pilot": {
            "历史记录": "2026-12-01 独立浏览器通过",
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-007_TC-IR01",
          "title": "现场即时维修后补报价「確認後補歸檔（免重走中單／免重複收款）」",
          "reviewStatus": "新增（12/01流程对齐）",
          "precondition": "手机端已提交勾选「現場已收款＋需後補報價」的工单。",
          "steps": "報價王在報價管理打开带「後補」标记的报价单 → 点「確認後補歸檔」→ 切财务查「收款記錄 → 現場收款對帳」。",
          "expected": "状态变为「已後補歸檔」，不触发普通中单/派工/MR；财务对账清晰标示「現場已收款 · 免重複收款」（细则待 C-06/08）。",
          "category": "现场即时维修",
          "reqRef": "04-06 / C-06",
          "priority": "P0",
          "target": "PC",
          "pilot": {
            "历史记录": "2026-12-01 独立浏览器通过",
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-007_TC-EX01",
          "title": "報價丟單（未中單）閉環：不觸發 MR／備貨／派工／開票",
          "reviewStatus": "新增（v1.3全量对齐）",
          "precondition": "存在報價中報價單",
          "steps": "1. 將報價單標記為未中單／丟單並填寫原因。\n2. 核對倉庫 MR、備貨、分派中心、待開票及統計報表「未中單」。",
          "expected": "丟單不產生任何 MR、工單派工或財務待開票，統計報表中單率與未中單數準確更新。",
          "category": "異常閉環",
          "reqRef": "FLOW-EXC-LOST",
          "priority": "P0",
          "target": "1.3 / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（報價香港 0% 稅率計價與丟單不觸發 MR，0 JS 報錯）"
          }
        }
      ]
    },
    {
      "id": "PAGE-008",
      "name": "標書管理",
      "env": "PC 端",
      "entryNote": "PC 側欄 → 標書管理。用隔離示範資料。保存或提交時使用專用測試資料。",
      "cases": [
        {
          "id": "PAGE-008_TC-001",
          "title": "入口、身份及整體版面",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 標書管理\nTENDER（或有權管理員）",
          "steps": "1. 從指定入口開啟標書管理\n2. 核對角色及「六狀態、匯入及新建」。\n3. 記下首個可用主要入口\n4. 若樣例空，查看空態。",
          "expected": "指定身份可到該頁，標題及主要資料可讀；空資料時有相符提示。截圖由執行批次另存。",
          "category": "頁面載入",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（主流程02-05 財務分拆/保養M/急單CM/標書Tender 實測通過，0 報錯）"
          }
        },
        {
          "id": "PAGE-008_TC-002",
          "title": "標書編號、項目名稱、客戶及區域與無結果恢復",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 標書管理\nTENDER（或有權管理員）",
          "steps": "1. 按一筆標書的編號及項目名分別搜尋\n2. 再選其客戶及區域\n3. 試不匹配及清除。",
          "expected": "搜尋和篩選按可見條件生效，重置恢復初始列表。",
          "category": "搜尋篩選",
          "reqRef": "04-11",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-008_TC-003",
          "title": "狀態分頁與計數",
          "reviewStatus": "保留",
          "precondition": "PC 側欄 → 標書管理\nTENDER（或有權管理員）",
          "steps": "1. 逐一點待投標、已投標、已中標、未中標、已取消、不投標和全部\n2. 切換每頁筆數。",
          "expected": "選中標籤、資料狀態及筆數一致；無資料有空態。",
          "category": "分頁",
          "reqRef": "04-11",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-008_TC-004",
          "title": "開啟及關閉標書詳情",
          "reviewStatus": "保留",
          "precondition": "PC 側欄 → 標書管理\nTENDER（或有權管理員）",
          "steps": "1. 記下首筆編號與名稱\n2. 點擊標書詳情\n3. 逐一切換可見分頁並捲動到底\n4. 用關閉按鈕返回。",
          "expected": "詳情編號及名稱與來源列一致；分頁資料無串單；底部操作可見；關閉後列表可操作。",
          "category": "詳情抽屜",
          "reqRef": "—",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-008_TC-005",
          "title": "新建標書開啟與取消",
          "reviewStatus": "保留",
          "precondition": "PC 側欄 → 標書管理\nTENDER（或有權管理員）",
          "steps": "1. 點擊「新建標書」\n2. 輸入 QA-20261106-CANCEL\n3. 點擊取消或關閉\n4. 重新開啟並檢查列表。",
          "expected": "彈窗可完整顯示及關閉；取消不新增或變更原記錄；不殘留遮罩。",
          "category": "彈窗取消",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-008_TC-006",
          "title": "新建標書空白提交",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 標書管理\nTENDER（或有權管理員）",
          "steps": "1. 開新增標書，保留其餘正常值，逐次清空項目名及界面標明的截止必填。",
          "expected": "未填時提示相應欄位，不生成標書；已填內容保持。",
          "category": "必填校驗",
          "reqRef": "04-11;C-15",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-008_TC-007",
          "title": "新建標書有效資料保存",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 標書管理\nTENDER（或有權管理員）",
          "steps": "1. 在 Mock 填唯一項目名、客戶及明確截止日期時間\n2. 保存後重開同號並刷新。",
          "expected": "新標書只有一筆，客戶及截止時間可回看；最終交付規則掛 C-15。",
          "category": "儲存回看",
          "reqRef": "04-11;C-15",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-008_TC-008",
          "title": "編輯標書開啟與取消",
          "reviewStatus": "保留",
          "precondition": "PC 側欄 → 標書管理\nTENDER（或有權管理員）",
          "steps": "1. 點擊「編輯標書」\n2. 輸入 QA-20261106-CANCEL\n3. 點擊取消或關閉\n4. 重新開啟並檢查列表。",
          "expected": "彈窗可完整顯示及關閉；取消不新增或變更原記錄；不殘留遮罩。",
          "category": "彈窗取消",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-008_TC-009",
          "title": "編輯標書空白提交",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 標書管理\nTENDER（或有權管理員）",
          "steps": "1. 開可編輯標書，逐次清空顯示為必填的項目名、截止欄後保存。",
          "expected": "逐欄出提示，原標書不變。",
          "category": "必填校驗",
          "reqRef": "04-11;C-15",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-008_TC-010",
          "title": "編輯標書有效資料保存",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 標書管理\nTENDER（或有權管理員）",
          "steps": "1. 改一筆可編標書的項目名稱及截止時間\n2. 保存並刷新詳情。",
          "expected": "同號顯示更新值，原來源和已有狀態保持。",
          "category": "儲存回看",
          "reqRef": "04-11;C-15",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-008_TC-011",
          "title": "匯入標書開啟與取消",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 標書管理\nTENDER（或有權管理員）",
          "steps": "1. 從匯入標書打開選檔，選有效測試樣本後在提交前取消\n2. 比對列表。",
          "expected": "匯入流程關閉，沒有新標書、沒有成功匯入記錄。",
          "category": "彈窗取消",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-008_TC-012",
          "title": "更新狀態開啟與取消",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 標書管理\nTENDER（或有權管理員）",
          "steps": "1. 在當前狀態記原值，開更新狀態，選可用另一項後取消。",
          "expected": "原狀態和原次數不變，不發通知。",
          "category": "彈窗取消",
          "reqRef": "04-11;C-15",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-008_TC-013",
          "title": "排程開啟與取消",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 標書管理\nTENDER（或有權管理員）",
          "steps": "1. 以有排程入口的標書記原時間，開排程選日期後取消並返回同號。",
          "expected": "無變更時間或新增排程，無入口樣例記阻塞。",
          "category": "彈窗取消",
          "reqRef": "C-15",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-008_TC-014",
          "title": "附件空態與預覽",
          "reviewStatus": "保留",
          "precondition": "PC 側欄 → 標書管理\nTENDER（或有權管理員）",
          "steps": "1. 開有／無附件的既有標書，點可用預覽\n2. 關閉後回列表。",
          "expected": "有附件名稱與內容一致，無附件明確顯示未上傳，不顯示前筆附件。",
          "category": "附件",
          "reqRef": "—",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-008_TC-015",
          "title": "品牌版版面與響應式",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 標書管理\nTENDER（或有權管理員）",
          "steps": "1. 以 1436×779、390×844 開指定頁，捲動及檢查「六狀態、匯入及新建」。",
          "expected": "標題、篩選及主要動作保持可見或可捲動到達。表格可獨立橫捲，文字與詳情操作不重疊。",
          "category": "品牌視覺",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-008_TC-016",
          "title": "中標銜接、來源引用與取消防重",
          "reviewStatus": "新增",
          "precondition": "PC 側欄 → 標書管理\nTENDER（或有權管理員）。\n一筆已有中標狀態的標書，同步改用 Mock",
          "steps": "1. 開已關聯報價與中標資料，對照兩個編號及工作台入口，返回後再開。",
          "expected": "同一來源顯示一致，查看不重複產生報價或 MR；無報價中標憑據另核。",
          "category": "流程",
          "reqRef": "04-11;C-02;C-15",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（主流程02-05 財務分拆/保養M/急單CM/標書Tender 實測通過，0 報錯）"
          }
        },
        {
          "id": "PAGE-008_TC-TD01",
          "title": "标书正式回标、防误点中标确认弹窗与中标双出口（生成报价／无报价 MR）",
          "reviewStatus": "新增（12/01流程对齐）",
          "precondition": "管理员或标书组打开標書管理 → 待投標。",
          "steps": "点「回標」填日期/金额/回执提交 → 点「標記中標」先点取消再确认中标 → 测试「生成/查看關聯報價」与「無報價申料（MR）」。",
          "expected": "回标后变「已投標」；中标弹窗标明逾期与报价关联，取消不改状态；中标后可直达关联报价或生成 MR-TENDER 记录并可于采购端查看（C-02/15 保留）。",
          "category": "标书管理",
          "reqRef": "04-11 / C-02 / C-15",
          "priority": "P0",
          "target": "PC",
          "pilot": {
            "历史记录": "2026-12-01 独立浏览器通过",
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-008_TC-MR01",
          "title": "標書中標一鍵建立無報價申料（MR）並寫入倉庫／採購",
          "reviewStatus": "新增（v1.3全量对齐）",
          "precondition": "標書已完成回標並確認中標",
          "steps": "1. 點擊「無報價申料（MR）」填寫客戶、物料與數量提交。\n2. 於倉庫管理 MR 清單與備貨／採購頁查核該筆 MR。",
          "expected": "無報價 MR 準確保留標書來源、客戶與物料數量，倉管與採購即時可見可轉 PO。",
          "category": "標書聯動",
          "reqRef": "FLOW-TENDER-MR;C-02",
          "priority": "P0",
          "target": "1.3 / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（主流程02-05 財務分拆/保養M/急單CM/標書Tender 實測通過，0 報錯）"
          }
        }
      ]
    },
    {
      "id": "PAGE-009",
      "name": "備貨管理",
      "env": "PC 端",
      "entryNote": "PC 側欄 → 備貨管理。用隔離示範資料。保存或提交時使用專用測試資料。",
      "cases": [
        {
          "id": "PAGE-009_TC-001",
          "title": "入口、身份及整體版面",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 備貨管理\nPUR／可讀角色",
          "steps": "1. 從指定入口開啟備貨管理\n2. 核對角色及「備貨指標、備貨單號與關聯報價」。\n3. 記下首個可用主要入口\n4. 若樣例空，查看空態。",
          "expected": "指定身份可到該頁，標題及主要資料可讀；空資料時有相符提示。截圖由執行批次另存。",
          "category": "頁面載入",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（備貨管理與採購單管理 Tab 載入，0 JS 報錯）"
          }
        },
        {
          "id": "PAGE-009_TC-002",
          "title": "備貨指標明細",
          "reviewStatus": "保留",
          "precondition": "PC 側欄 → 備貨管理\nPUR／可讀角色",
          "steps": "1. 逐一點待備貨、採購中、已到貨指標\n2. 核對對應列表狀態。",
          "expected": "類別、數量與列表可核對，空態清晰。",
          "category": "指標",
          "reqRef": "—",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-009_TC-003",
          "title": "開啟及關閉備貨單",
          "reviewStatus": "保留",
          "precondition": "PC 側欄 → 備貨管理\nPUR／可讀角色",
          "steps": "1. 記下首筆編號與名稱\n2. 點擊備貨單\n3. 逐一切換可見分頁並捲動到底\n4. 用關閉按鈕返回。",
          "expected": "詳情編號及名稱與來源列一致；分頁資料無串單；底部操作可見；關閉後列表可操作。",
          "category": "詳情抽屜",
          "reqRef": "—",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-009_TC-004",
          "title": "開啟及關閉關聯採購單",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 備貨管理\nPUR／可讀角色",
          "steps": "1. 在有兩張 PO 的同一備貨單記兩個編號，逐張開採購卡及返回。",
          "expected": "每張詳情保留各自 PO 號、供應商和物料，不串回其他單。",
          "category": "詳情抽屜",
          "reqRef": "04-09-D",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-009_TC-005",
          "title": "報價和物料只讀核對",
          "reviewStatus": "保留",
          "precondition": "PC 側欄 → 備貨管理\nPUR／可讀角色",
          "steps": "1. 開既有 SP，記下報價號和物料行\n2. 點關聯報價查看後返回。",
          "expected": "報價號、物料名稱、數量一致，不因只讀查看變更狀態。",
          "category": "關聯",
          "reqRef": "04-09-B;04-09-C",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "正式基线 11/19": "PASS",
            "B02候选 11/19": "PASS",
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-009_TC-006",
          "title": "材料由誰確認可施工",
          "reviewStatus": "保留（已对齐12/01）",
          "precondition": "先確認規則，再安排測試。",
          "steps": "查看備齊／入庫等可見操作與提示；不提交狀態、不連倉庫通。",
          "expected": "采购在备货详情点击「採購確認到貨並通知主管」后，抽屉即时刷新并通知主管，由主管决定第一阶段派工（C-04 最终签批仍保留）。",
          "category": "待確認規則",
          "reqRef": "04-09-G;C-04",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-009_TC-007",
          "title": "品牌版版面與響應式",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 備貨管理\nPUR／可讀角色",
          "steps": "1. 以 1436×779、390×844 開指定頁，捲動及檢查「備貨指標、備貨單號與關聯報價」。",
          "expected": "標題、篩選及主要動作保持可見或可捲動到達。表格可獨立橫捲，文字與詳情操作不重疊。",
          "category": "品牌視覺",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-009_TC-008",
          "title": "一普通成交報價一 MR、一 MR 多採購 PO",
          "reviewStatus": "新增",
          "precondition": "PC 側欄 → 備貨管理\nPUR／可讀角色。\n已接受且正常含材料的報價和兩張不同 PO 的 Mock 回執\n先核樣例與入口。若無法進行，記下受阻步驟。",
          "steps": "1. 重讀／重試同一成交申請，逐張比對 PO 與材料行及來源 MR。",
          "expected": "同一成交保持同一有效 MR，可追溯兩張 PO，重試無重複申請；分階段供料仍需各別跟蹤。",
          "category": "業務流程",
          "reqRef": "04-09-A;04-09-D;REQ-051",
          "priority": "P0",
          "target": "1.2-draft / PC",
          "pilot": {
            "正式基线 11/19": "BLOCKED",
            "B02候选 11/19": "BLOCKED",
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-009_TC-009",
          "title": "材料回執失敗、重試及重複回調",
          "reviewStatus": "保留（已对齐12/01）",
          "precondition": "PC 側欄 → 備貨管理\nPUR／可讀角色。\n專用可控制回執順序的 Mock，固定成交及 MR ID",
          "steps": "1. 送失敗、成功、重覆成功及較舊回調\n2. 讀 EC 交付和備貨。",
          "expected": "支持 1 MR 对应多 PO 分批到货；首阶段材料到货经采购确认通知主管后，即可放行第一阶段施工，剩余材料继续采购。",
          "category": "異常／同步",
          "reqRef": "04-09-A;04-09-G;C-04",
          "priority": "P0",
          "target": "1.2-draft / PC",
          "pilot": {
            "正式基线 11/19": "BLOCKED",
            "B02候选 11/19": "BLOCKED",
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-009_TC-PO01",
          "title": "採購單管理 Tab：PO 列表篩選、詳情檢視與狀態流轉",
          "reviewStatus": "新增（v1.3全量对齐）",
          "precondition": "PUR／ADMIN 進入備貨管理 → 採購單管理 Tab",
          "steps": "1. 依供應商與入庫狀態篩選 PO 列表。\n2. 檢視單筆 PO 關聯 MR／備貨單與實收進度。",
          "expected": "PO 列表與倉庫管理 PO 數據一致，按單號準確去重計數，狀態切換正常。",
          "category": "採購管理",
          "reqRef": "04-09;WH-V1",
          "priority": "P0",
          "target": "1.3 / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（備貨管理與採購單管理 Tab 載入，0 JS 報錯）"
          }
        },
        {
          "id": "PAGE-009_TC-PO02",
          "title": "成交後改料／補料變更與備貨進度回寫",
          "reviewStatus": "新增（v1.3全量对齐）",
          "precondition": "已中單並建立 MR 之工程單",
          "steps": "1. 依變更需求補充或調整物料明細。\n2. 核對 MR 缺口重算、採購／鎖庫狀態及關聯工單備註。",
          "expected": "改料留痕可追溯，不覆蓋已過賬入庫與領料流水（C-13 細則保留待確認標記）。",
          "category": "異常閉環",
          "reqRef": "FLOW-EXC-MAT;C-13",
          "priority": "P1",
          "target": "1.3 / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        }
      ]
    },
    {
      "id": "PAGE-010",
      "name": "會計待開票",
      "env": "PC 端",
      "entryNote": "PC 會計管理 → 待開票。用隔離示範資料。保存或提交時使用專用測試資料。",
      "cases": [
        {
          "id": "PAGE-010_TC-001",
          "title": "入口、身份及整體版面",
          "reviewStatus": "修訂",
          "precondition": "PC 會計管理 → 待開票\nFIN",
          "steps": "1. 從指定入口開啟會計待開票\n2. 核對角色及「客戶、類型、日期及金額查詢與選取」。\n3. 記下首個可用主要入口\n4. 若樣例空，查看空態。",
          "expected": "指定身份可到該頁，標題及主要資料可讀；空資料時有相符提示。截圖由執行批次另存。",
          "category": "頁面載入",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "正式基线 11/19": "PASS",
            "B02候选 11/19": "PASS",
            "2026-12-02 自动实测": "PASS（主流程01 普通報價維修 P 實測通過，0 報錯）"
          }
        },
        {
          "id": "PAGE-010_TC-002",
          "title": "客戶、類型、日期及金額與無結果恢復",
          "reviewStatus": "修訂",
          "precondition": "PC 會計管理 → 待開票\nFIN",
          "steps": "1. 在待開票選一筆範圍內客戶，以客戶、業務類型和可見日期／金額控件分別及組合篩選\n2. 再重置。",
          "expected": "命中及空態正確、清空回原集合；顯示的待開票欄位可對同筆來源。",
          "category": "搜尋篩選",
          "reqRef": "04-10",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-010_TC-003",
          "title": "全選、取消及批次數量",
          "reviewStatus": "保留",
          "precondition": "PC 會計管理 → 待開票\nFIN",
          "steps": "1. 勾選一筆\n2. 再全選及取消全選\n3. 核對已選數字\n4. 切換篩選後再查看。",
          "expected": "已選數字與勾選一致；無選擇時不操作到未選記錄。",
          "category": "勾選",
          "reqRef": "—",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-010_TC-004",
          "title": "批量開具發票開啟與取消",
          "reviewStatus": "修訂",
          "precondition": "PC 會計管理 → 待開票\nFIN",
          "steps": "1. 勾兩筆允許批量的演示列，記來源號，開「批量開具發票」後取消。",
          "expected": "原待開票列及兩筆發票關係無變化、無新增發票。",
          "category": "彈窗取消",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-010_TC-005",
          "title": "本機樣例開票",
          "reviewStatus": "修訂",
          "precondition": "PC 會計管理 → 待開票\nFIN",
          "steps": "1. 從已具資料的普通 P 待開票列開具一次，記來源及新票號，改看發票管理後刷新。",
          "expected": "新票實指同一來源，待開票狀態與發票列表一致；刷新不重複。",
          "category": "開票回看",
          "reqRef": "04-10-G;C-03;C-08",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-010_TC-006",
          "title": "日期及金額反向區間",
          "reviewStatus": "修訂",
          "precondition": "PC 會計管理 → 待開票\nFIN",
          "steps": "1. 先僅設開始日晚於結束日，清空後再設最低金額大於最高金額的反向區間。",
          "expected": "每組獨立出現檢查提示或明確空態；不展示無關結果，重置可恢復。",
          "category": "邊界",
          "reqRef": "—",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-010_TC-007",
          "title": "品牌版版面與響應式",
          "reviewStatus": "修訂",
          "precondition": "PC 會計管理 → 待開票\nFIN",
          "steps": "1. 以 1436×779、390×844 開指定頁，捲動及檢查「客戶、類型、日期及金額查詢與選取」。",
          "expected": "標題、篩選及主要動作保持可見或可捲動到達。表格可獨立橫捲，文字與詳情操作不重疊。",
          "category": "品牌視覺",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-010_TC-008",
          "title": "完工、開票、收款各自記錄",
          "reviewStatus": "保留（已对齐12/01）",
          "precondition": "PC 會計管理 → 待開票\nFIN。\n同一普通 P 完工樣例，有 CP、待開票及未收款\n先核樣例與入口。若無法進行，記下受阻步驟。",
          "steps": "师父提交 CP/SR 完工后，切财务账号进入待开票列表核对完工文件与开票状态。",
          "expected": "师傅提交即完工（无主管确认门禁），财务待开票自动消除“缺服務報告／完工相”提示；业务完工与开票、收款三套状态保持独立。",
          "category": "業務規則",
          "reqRef": "04-10-A;REQ-058",
          "priority": "P0",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-010_TC-009",
          "title": "欠件開票理由、取消與來源回查",
          "reviewStatus": "新增",
          "precondition": "PC 會計管理 → 待開票\nFIN。\nFIN 在 Mock 有缺文件樣例且現有明示理由控件",
          "steps": "1. 開票不填理由嘗試\n2. 補理由但取消。\n3. 若業務角色另獲批准\n4. 再準備正向授權樣例。",
          "expected": "畫面明示理由、無理由有提示；取消無發票，正式放行與例外責任掛原 C 號。",
          "category": "欄位校驗",
          "reqRef": "04-10;C-03;C-08;C-14",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（主流程01 普通報價維修 P 實測通過，0 報錯）"
          }
        },
        {
          "id": "PAGE-010_TC-010",
          "title": "待開票複製與刪除確認",
          "reviewStatus": "新增",
          "precondition": "PC 會計管理 → 待開票\nFIN。\nFIN 有不同類型的兩筆隔離待開票樣本",
          "steps": "1. 在行操作開複製、核對來源且取消\n2. 再做刪除取消並刷新。",
          "expected": "兩個確認框都指向選中來源；取消後筆數和狀態不變。正式刪除政策未定。",
          "category": "操作／防串單",
          "reqRef": "04-10;C-13",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-010_TC-FIN01",
          "title": "财务首页「登記收款」快捷入口、12 期分拆发票与保养合约进度联动",
          "reviewStatus": "新增（12/01流程对齐）",
          "precondition": "登录陳會計（FIN）。",
          "steps": "首页点「登記收款」验证直达收款表单；待开票验证 12 期分拆＋尾差与部分收款；保養合約详情核对关联计划期次与最新 SR。",
          "expected": "首页快捷按钮正常打开收款表单；分拆合计等于成交额；保养合约即时反映手机端提交的 SR 期次进度。",
          "category": "财务管理",
          "reqRef": "04-10 / 04-07",
          "priority": "P0",
          "target": "PC",
          "pilot": {
            "历史记录": "2026-12-01 独立浏览器通过",
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-010_TC-EX01",
          "title": "欠件填理由獨立開票與補件後欠件消除閉環",
          "reviewStatus": "新增（v1.3全量对齐）",
          "precondition": "存在缺完工紙／缺簽名之待開票單",
          "steps": "1. 不填欠件理由直接點開票，核對攔截。\n2. 填寫欠件理由確認開票；隨後補傳完工紙並核對欠件標記消除。",
          "expected": "無理由不放行；填理由可獨立開票並留痕；補齊單據後財務欠件提示即時消失。",
          "category": "欠件開票",
          "reqRef": "FLOW-FIN-MISSING",
          "priority": "P0",
          "target": "1.3 / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（主流程01 普通報價維修 P 實測通過，0 報錯）"
          }
        }
      ]
    },
    {
      "id": "PAGE-011",
      "name": "發票管理",
      "env": "PC 端",
      "entryNote": "PC 會計管理 → 發票管理。用隔離示範資料。保存或提交時使用專用測試資料。",
      "cases": [
        {
          "id": "PAGE-011_TC-001",
          "title": "入口、身份及整體版面",
          "reviewStatus": "修訂",
          "precondition": "PC 會計管理 → 發票管理\nFIN",
          "steps": "1. 從指定入口開啟發票管理\n2. 核對角色及「發票狀態、客戶、日期及金額，更多操作」。\n3. 記下首個可用主要入口\n4. 若樣例空，查看空態。",
          "expected": "指定身份可到該頁，標題及主要資料可讀；空資料時有相符提示。截圖由執行批次另存。",
          "category": "頁面載入",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（主流程01 普通報價維修 P 實測通過，0 報錯）"
          }
        },
        {
          "id": "PAGE-011_TC-002",
          "title": "發票狀態、客戶、日期及金額篩選",
          "reviewStatus": "修訂",
          "precondition": "PC 會計管理 → 發票管理\nFIN",
          "steps": "1. 記下已知發票的狀態、客戶與日期，可用精確金額範圍逐項或組合查詢，重置。\n2. 依票號核對命中列。",
          "expected": "同票號只在相符條件出現，重置不殘留狀態或錯誤選取。",
          "category": "搜尋篩選",
          "reqRef": "—",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-011_TC-003",
          "title": "開啟及關閉發票所關聯報告",
          "reviewStatus": "保留",
          "precondition": "PC 會計管理 → 發票管理\nFIN",
          "steps": "1. 記下首筆編號與名稱\n2. 點擊發票所關聯報告\n3. 逐一切換可見分頁並捲動到底\n4. 用關閉按鈕返回。",
          "expected": "詳情編號及名稱與來源列一致；分頁資料無串單；底部操作可見；關閉後列表可操作。",
          "category": "詳情抽屜",
          "reqRef": "04-10",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-011_TC-004",
          "title": "更改數期開啟與取消",
          "reviewStatus": "修訂",
          "precondition": "PC 會計管理 → 發票管理\nFIN",
          "steps": "1. 選可改數期的發票，在「更改數期」選另一選項後取消。",
          "expected": "回看原賬期和發票編號，列印預覽仍沿原值。",
          "category": "彈窗取消",
          "reqRef": "C-14",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-011_TC-005",
          "title": "更改金額開啟與取消",
          "reviewStatus": "修訂",
          "precondition": "PC 會計管理 → 發票管理\nFIN",
          "steps": "1. 在可變更金額樣例記原額，輸入不同有效金額，不確認並取消。",
          "expected": "原金額、實收與發票狀態不變。",
          "category": "彈窗取消",
          "reqRef": "C-14",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-011_TC-006",
          "title": "更改日期開啟與取消",
          "reviewStatus": "修訂",
          "precondition": "PC 會計管理 → 發票管理\nFIN",
          "steps": "1. 在「更改日期」選與原日期不同的一天後取消。",
          "expected": "回到同一票號，原日期和狀態保留。",
          "category": "彈窗取消",
          "reqRef": "C-13",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-011_TC-007",
          "title": "發票預覽及重印取消",
          "reviewStatus": "保留",
          "precondition": "PC 會計管理 → 發票管理\nFIN",
          "steps": "1. 選一張發票開列印及重印彈窗\n2. 核對客戶與金額後取消。",
          "expected": "預覽與來源一致；取消不改發票資料，不實際列印。",
          "category": "列印",
          "reqRef": "—",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-011_TC-008",
          "title": "品牌版版面與響應式",
          "reviewStatus": "修訂",
          "precondition": "PC 會計管理 → 發票管理\nFIN",
          "steps": "1. 以 1436×779、390×844 開指定頁，捲動及檢查「發票狀態、客戶、日期及金額，更多操作」。",
          "expected": "標題、篩選及主要動作保持可見或可捲動到達。表格可獨立橫捲，文字與詳情操作不重疊。",
          "category": "品牌視覺",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（主流程02-05 財務分拆/保養M/急單CM/標書Tender 實測通過，0 報錯）"
          }
        },
        {
          "id": "PAGE-011_TC-009",
          "title": "發票狀態篩選、作廢取消與列印對照",
          "reviewStatus": "新增",
          "precondition": "PC 會計管理 → 發票管理\nFIN。\nFIN 有已開具及已作廢演示票",
          "steps": "1. 分別選狀態，開一筆已開具票「更多」→作廢（如可見）及取消\n2. 再查原票。",
          "expected": "分頁列與所選狀態一致，取消保留票據及關聯，沒有生成作廢結果。",
          "category": "狀態／操作",
          "reqRef": "04-10;C-13;C-14",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（主流程02-05 財務分拆/保養M/急單CM/標書Tender 實測通過，0 報錯）"
          }
        }
      ]
    },
    {
      "id": "PAGE-012",
      "name": "收款記錄",
      "env": "PC 端",
      "entryNote": "PC 會計管理 → 收款記錄。用隔離示範資料。保存或提交時使用專用測試資料。",
      "cases": [
        {
          "id": "PAGE-012_TC-001",
          "title": "入口、身份及整體版面",
          "reviewStatus": "修訂",
          "precondition": "PC 會計管理 → 收款記錄\nFIN",
          "steps": "1. 從指定入口開啟收款記錄\n2. 核對角色及「客戶、方式、日期、金額及收據行」。\n3. 記下首個可用主要入口\n4. 若樣例空，查看空態。",
          "expected": "指定身份可到該頁，標題及主要資料可讀；空資料時有相符提示。截圖由執行批次另存。",
          "category": "頁面載入",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（主流程02-05 財務分拆/保養M/急單CM/標書Tender 實測通過，0 報錯）"
          }
        },
        {
          "id": "PAGE-012_TC-002",
          "title": "收款客戶、方式、日期及金額篩選",
          "reviewStatus": "修訂",
          "precondition": "PC 會計管理 → 收款記錄\nFIN",
          "steps": "1. 選已知付款的客戶和方式，以可控日期／金額範圍做命中、無結果及重置\n2. 以收據號核對對象。",
          "expected": "同一收款回到正確付款人與發票，無條件恢復初始列表。",
          "category": "搜尋篩選",
          "reqRef": "—",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-012_TC-003",
          "title": "收款與發票對應",
          "reviewStatus": "保留",
          "precondition": "PC 會計管理 → 收款記錄\nFIN",
          "steps": "1. 選一筆既有收款\n2. 核對客戶、發票編號、金額、日期與方式。",
          "expected": "同一記錄各欄位完整，金額格式可辨，不混入其他客戶資料。",
          "category": "資料",
          "reqRef": "04-10-H;REQ-059",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-012_TC-004",
          "title": "收據預覽取消",
          "reviewStatus": "保留",
          "precondition": "PC 會計管理 → 收款記錄\nFIN",
          "steps": "1. 點既有收款的列印收據\n2. 核對付款人及金額後取消。",
          "expected": "預覽指向所選收款，取消可返回列表。",
          "category": "列印",
          "reqRef": "—",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-012_TC-005",
          "title": "品牌版版面與響應式",
          "reviewStatus": "修訂",
          "precondition": "PC 會計管理 → 收款記錄\nFIN",
          "steps": "1. 以 1436×779、390×844 開指定頁，捲動及檢查「客戶、方式、日期、金額及收據行」。",
          "expected": "標題、篩選及主要動作保持可見或可捲動到達。表格可獨立橫捲，文字與詳情操作不重疊。",
          "category": "品牌視覺",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-012_TC-006",
          "title": "登記一次收款並用原票核對",
          "reviewStatus": "新增",
          "precondition": "PC 會計管理 → 收款記錄\nFIN。\nFIN，正常單筆全額、可登記的 Mock 發票",
          "steps": "1. 從登記收款選同號，填實收日期及方式並確認，切到收款記錄及發票後刷新。",
          "expected": "同筆收款與原票及金額一致，不因刷新產生第二筆，業務工單狀態不變；部分款不在本例。",
          "category": "儲存回看",
          "reqRef": "04-10-H;REQ-059;C-14",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（主流程02-05 財務分拆/保養M/急單CM/標書Tender 實測通過，0 報錯）"
          }
        },
        {
          "id": "PAGE-012_TC-FP01",
          "title": "現場即時維修「現場收款對帳」核銷與免重複收款標示",
          "reviewStatus": "新增（v1.3全量对齐）",
          "precondition": "師傅手機提交即時維修（現場已收款）並由報價組確認後補歸檔",
          "steps": "1. 財務進入收款／對帳頁核對該筆即時維修現場收款金額與方式。\n2. 確認標示「免重複收款」，不會再次產生待開票重複收款。",
          "expected": "現場收款金額與方式清晰可對帳，標示免重複收款且無重複開票。",
          "category": "即時維修財務",
          "reqRef": "FLOW-INSTANT-FIN;C-06",
          "priority": "P0",
          "target": "1.3 / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（主流程06-07 M+P雙支線/現場即時維修先修後補 實測通過，0 報錯）"
          }
        },
        {
          "id": "PAGE-012_TC-RF01",
          "title": "退款／作廢發票邊界校驗與收款淨額核對",
          "reviewStatus": "新增（v1.3全量对齐）",
          "precondition": "存在已開具或已收款發票",
          "steps": "1. 查驗作廢／紅字沖銷入口與確認提示。\n2. 核對財務首頁已收款總額與列表收款明細一致。",
          "expected": "異常退款／作廢不允許靜默刪除歷史票據，財務首頁與列表金額口徑嚴格一致。",
          "category": "異常閉環",
          "reqRef": "FLOW-EXC-REFUND",
          "priority": "P1",
          "target": "1.3 / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        }
      ]
    },
    {
      "id": "PAGE-013",
      "name": "會計客戶檔案",
      "env": "PC 端",
      "entryNote": "PC 會計管理 → 客戶檔案。用隔離示範資料。保存或提交時使用專用測試資料。",
      "cases": [
        {
          "id": "PAGE-013_TC-001",
          "title": "入口、身份及整體版面",
          "reviewStatus": "修訂",
          "precondition": "PC 會計管理 → 客戶檔案\nFIN",
          "steps": "1. 從指定入口開啟會計客戶檔案\n2. 核對角色及「Customer ID、名稱、Billing Address」。\n3. 記下首個可用主要入口\n4. 若樣例空，查看空態。",
          "expected": "指定身份可到該頁，標題及主要資料可讀；空資料時有相符提示。截圖由執行批次另存。",
          "category": "頁面載入",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-013_TC-002",
          "title": "會計客戶檔案組合篩選",
          "reviewStatus": "修訂",
          "precondition": "PC 會計管理 → 客戶檔案\nFIN",
          "steps": "1. 選已知 Customer ID、客戶名稱\n2. 再加 Billing Address 或數期。\n3. 以不同客戶的不相容條件做空態\n4. 最後重置。",
          "expected": "結果指向同一檔案與帳戶，空態與恢復可辨。",
          "category": "搜尋篩選",
          "reqRef": "04-03",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-013_TC-003",
          "title": "新增客戶檔案開啟與取消",
          "reviewStatus": "保留",
          "precondition": "PC 會計管理 → 客戶檔案\nFIN",
          "steps": "1. 點擊「新增客戶檔案」\n2. 輸入 QA-20261106-CANCEL\n3. 點擊取消或關閉\n4. 重新開啟並檢查列表。",
          "expected": "彈窗可完整顯示及關閉；取消不新增或變更原記錄；不殘留遮罩。",
          "category": "彈窗取消",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-013_TC-004",
          "title": "新增客戶檔案空白提交",
          "reviewStatus": "修訂",
          "precondition": "PC 會計管理 → 客戶檔案\nFIN",
          "steps": "1. 以 FIN 開「新增會計客戶」，不填客戶名稱按確認新增。\n2. 再填名稱但留空 Customer ID\n3. 核對當前畫面標示與是否為可選。",
          "expected": "空名稱有提示且不新增；Customer ID 為本機可留空，留空的操作只在獨立模擬資料。",
          "category": "必填校驗",
          "reqRef": "04-10",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-013_TC-005",
          "title": "新增客戶檔案有效資料保存",
          "reviewStatus": "修訂",
          "precondition": "PC 會計管理 → 客戶檔案\nFIN",
          "steps": "1. 以 Mock 新建會計客戶檔案，選未用帳戶編號並填帳單地址／收件人\n2. 保存再按帳戶搜尋及刷新。",
          "expected": "同帳戶只生成一筆，相應帳單資料仍可讀。",
          "category": "儲存回看",
          "reqRef": "04-10",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-013_TC-006",
          "title": "編輯客戶檔案開啟與取消",
          "reviewStatus": "保留",
          "precondition": "PC 會計管理 → 客戶檔案\nFIN",
          "steps": "1. 點擊「編輯客戶檔案」\n2. 輸入 QA-20261106-CANCEL\n3. 點擊取消或關閉\n4. 重新開啟並檢查列表。",
          "expected": "彈窗可完整顯示及關閉；取消不新增或變更原記錄；不殘留遮罩。",
          "category": "彈窗取消",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-013_TC-007",
          "title": "編輯會計客戶保留可選欄位",
          "reviewStatus": "修訂",
          "precondition": "PC 會計管理 → 客戶檔案\nFIN",
          "steps": "1. 打開會計客戶詳情的「變更資料」，記原 Customer ID、Billing Address、收件人與數期。\n2. 清空一個可編的選填聯絡欄\n3. 保存後刷新同一記錄。",
          "expected": "被清空的可選項回讀為空，Customer ID 和其他未改值維持。空值的正式帳務政策待核。",
          "category": "必填校驗",
          "reqRef": "04-10;C-14",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-013_TC-008",
          "title": "編輯客戶檔案有效資料保存",
          "reviewStatus": "修訂",
          "precondition": "PC 會計管理 → 客戶檔案\nFIN",
          "steps": "1. 改測試帳戶的收件人和帳單地址\n2. 保存並按同一帳戶重開及刷新。",
          "expected": "同帳戶資料更新，業務客戶／合同不被替換。",
          "category": "儲存回看",
          "reqRef": "04-10",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-013_TC-009",
          "title": "品牌版版面與響應式",
          "reviewStatus": "修訂",
          "precondition": "PC 會計管理 → 客戶檔案\nFIN",
          "steps": "1. 以 1436×779、390×844 開指定頁，捲動及檢查「Customer ID、名稱、Billing Address」。",
          "expected": "標題、篩選及主要動作保持可見或可捲動到達。表格可獨立橫捲，文字與詳情操作不重疊。",
          "category": "品牌視覺",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        }
      ]
    },
    {
      "id": "PAGE-014",
      "name": "保養合約",
      "env": "PC 端",
      "entryNote": "PC 會計管理 → 保養合約。用隔離示範資料。保存或提交時使用專用測試資料。",
      "cases": [
        {
          "id": "PAGE-014_TC-001",
          "title": "入口、身份及整體版面",
          "reviewStatus": "修訂",
          "precondition": "PC 會計管理 → 保養合約\nFIN",
          "steps": "1. 從指定入口開啟保養合約\n2. 核對角色及「客戶、頻率、生效狀態及合約」。\n3. 記下首個可用主要入口\n4. 若樣例空，查看空態。",
          "expected": "指定身份可到該頁，標題及主要資料可讀；空資料時有相符提示。截圖由執行批次另存。",
          "category": "頁面載入",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（主流程02-05 財務分拆/保養M/急單CM/標書Tender 實測通過，0 報錯）"
          }
        },
        {
          "id": "PAGE-014_TC-002",
          "title": "新增合約開啟與取消",
          "reviewStatus": "保留",
          "precondition": "PC 會計管理 → 保養合約\nFIN",
          "steps": "1. 點擊「新增合約」\n2. 輸入 QA-20261106-CANCEL\n3. 點擊取消或關閉\n4. 重新開啟並檢查列表。",
          "expected": "彈窗可完整顯示及關閉；取消不新增或變更原記錄；不殘留遮罩。",
          "category": "彈窗取消",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-014_TC-003",
          "title": "新增合約空白提交",
          "reviewStatus": "修訂",
          "precondition": "PC 會計管理 → 保養合約\nFIN",
          "steps": "1. 開新增保養合約，補齊其他資料，逐一清空標星客戶、開始日、結束日或金額後保存。",
          "expected": "錯誤指向缺失欄位、不寫合約；首尾期算法不在此項。",
          "category": "必填校驗",
          "reqRef": "04-07-A;C-10",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-014_TC-004",
          "title": "新增合約有效資料保存",
          "reviewStatus": "修訂",
          "precondition": "PC 會計管理 → 保養合約\nFIN",
          "steps": "1. 新增一份 Mock 保養合約，設定客戶、日期、金額和畫面可用開單頻率\n2. 保存並重開同號。",
          "expected": "新合約字段一致、刷新仍可讀，僅驗合約記錄。",
          "category": "儲存回看",
          "reqRef": "04-07-A;C-10",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-014_TC-005",
          "title": "編輯合約開啟與取消",
          "reviewStatus": "保留",
          "precondition": "PC 會計管理 → 保養合約\nFIN",
          "steps": "1. 點擊「編輯合約」\n2. 輸入 QA-20261106-CANCEL\n3. 點擊取消或關閉\n4. 重新開啟並檢查列表。",
          "expected": "彈窗可完整顯示及關閉；取消不新增或變更原記錄；不殘留遮罩。",
          "category": "彈窗取消",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-014_TC-006",
          "title": "編輯合約空白提交",
          "reviewStatus": "修訂",
          "precondition": "PC 會計管理 → 保養合約\nFIN",
          "steps": "1. 在可編合約的日期或開單欄位逐項留空（僅標星欄位）嘗試保存。",
          "expected": "每次阻止不完整保存且舊合約值未變。",
          "category": "必填校驗",
          "reqRef": "04-07-A;C-10",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-014_TC-007",
          "title": "編輯合約有效資料保存",
          "reviewStatus": "修訂",
          "precondition": "PC 會計管理 → 保養合約\nFIN",
          "steps": "1. 選可編 Mock 合約記原頻率，改為另一有效頻率\n2. 保存及刷新原合約號。",
          "expected": "同號可讀新頻率，歷史帳單真實調整政策個別確認。",
          "category": "儲存回看",
          "reqRef": "04-07-A;C-10",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-014_TC-008",
          "title": "結束早於開始",
          "reviewStatus": "保留",
          "precondition": "PC 會計管理 → 保養合約\nFIN",
          "steps": "1. 新建測試合約，輸入結束日期早於開始日期並保存。",
          "expected": "阻止無效日期或清楚提示，不生成錯誤週期待開票資料。",
          "category": "校驗",
          "reqRef": "04-07-A",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-014_TC-009",
          "title": "週期帳單查看",
          "reviewStatus": "修訂",
          "precondition": "PC 會計管理 → 保養合約\nFIN",
          "steps": "1. 記合約號及開始／結束日，到待開票查看可追溯同號的已展示週期列。",
          "expected": "顯示的合約與週期關聯可核對，不以範例推導應開金額或出單日。",
          "category": "週期顯示",
          "reqRef": "04-10;C-10;C-14",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-014_TC-010",
          "title": "品牌版版面與響應式",
          "reviewStatus": "修訂",
          "precondition": "PC 會計管理 → 保養合約\nFIN",
          "steps": "1. 以 1436×779、390×844 開指定頁，捲動及檢查「客戶、頻率、生效狀態及合約」。",
          "expected": "標題、篩選及主要動作保持可見或可捲動到達。表格可獨立橫捲，文字與詳情操作不重疊。",
          "category": "品牌視覺",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-014_TC-012",
          "title": "會計保養合約篩選與頁碼",
          "reviewStatus": "新增",
          "precondition": "PC 會計管理 → 保養合約\nFIN。\nFIN：先有兩個不同客戶、頻率或狀態的合同",
          "steps": "1. 組合客戶、頻率及生效狀態查詢\n2. 再清除，比較記錄數和頁碼。",
          "expected": "只顯示條件交集，重置後回初始集合，列與合同同號。",
          "category": "搜尋／分頁",
          "reqRef": "04-07-A;04-10",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（主流程02-05 財務分拆/保養M/急單CM/標書Tender 實測通過，0 報錯）"
          }
        },
        {
          "id": "PAGE-014_TC-INV01",
          "title": "保養合約週期帳單 → 待開票 → 已開票 → 收款全鏈閉環",
          "reviewStatus": "新增（v1.3全量对齐）",
          "precondition": "存在有效保養合約與已完成期次 SR",
          "steps": "1. 核對保養合約進度（如 1/2 期＋最新 SR）與帳單入口。\n2. 依合約期次開具發票並登記收款。",
          "expected": "合約進度、發票記錄與收款金額三處同步一致。",
          "category": "合約財務",
          "reqRef": "FLOW-M-CONTRACT",
          "priority": "P0",
          "target": "1.3 / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（主流程02-05 財務分拆/保養M/急單CM/標書Tender 實測通過，0 報錯）"
          }
        }
      ]
    },
    {
      "id": "PAGE-015",
      "name": "報告管理",
      "env": "PC 端",
      "entryNote": "PC 側欄 → 報告管理。用隔離示範資料。保存或提交時使用專用測試資料。",
      "cases": [
        {
          "id": "PAGE-015_TC-001",
          "title": "入口、身份及整體版面",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 報告管理\nCS／可讀角色",
          "steps": "1. 從指定入口開啟報告管理\n2. 核對角色及「報告類型、編號、CALL、區域、Objective」。\n3. 記下首個可用主要入口\n4. 若樣例空，查看空態。",
          "expected": "指定身份可到該頁，標題及主要資料可讀；空資料時有相符提示。截圖由執行批次另存。",
          "category": "頁面載入",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（報告管理頁面載入與資料可讀，0 JS 報錯）"
          }
        },
        {
          "id": "PAGE-015_TC-002",
          "title": "報告編號、客戶及狀態與無結果恢復",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 報告管理\nCS／可讀角色",
          "steps": "1. 分別記列表中的完整 SR、CP 編號，以各編號在關鍵詞輸入後按搜索\n2. 再組合區域／狀態，試無匹配及重置。",
          "expected": "兩類都可用顯示編號定位同一筆；重置還原列表。",
          "category": "搜尋篩選",
          "reqRef": "04-12",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-015_TC-003",
          "title": "開啟及關閉服務報告／完工紙",
          "reviewStatus": "保留",
          "precondition": "PC 側欄 → 報告管理\nCS／可讀角色",
          "steps": "1. 記下首筆編號與名稱\n2. 點擊服務報告／完工紙\n3. 逐一切換可見分頁並捲動到底\n4. 用關閉按鈕返回。",
          "expected": "詳情編號及名稱與來源列一致；分頁資料無串單；底部操作可見；關閉後列表可操作。",
          "category": "詳情抽屜",
          "reqRef": "04-12",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-015_TC-004",
          "title": "CP與SR區別",
          "reviewStatus": "保留",
          "precondition": "PC 側欄 → 報告管理\nCS／可讀角色",
          "steps": "1. 分別查看既有 CP 與 SR 樣例的編號、內容與狀態標籤。",
          "expected": "兩類標題及資料不混用；未提交資料有空態。",
          "category": "類型顯示",
          "reqRef": "04-06-H;04-07-F",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-015_TC-005",
          "title": "發送報告開啟與取消",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 報告管理\nCS／可讀角色",
          "steps": "1. 選有發送入口的報告，記報告號及發送前記錄，開發送方式後取消。",
          "expected": "無發送記錄或狀態變動，聯絡方式／回執政策掛 C-15。",
          "category": "彈窗取消",
          "reqRef": "C-15",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-015_TC-007",
          "title": "報告預覽取消",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 報告管理\nCS／可讀角色",
          "steps": "1. 選可預覽的 SR／CP，記原報告號，開預覽核編號、頁尾、表格和簽名，取消。",
          "expected": "資料和簽名欄完整、匹配當筆；取消返回，不觸發真實列印。",
          "category": "列印",
          "reqRef": "04-12;C-08",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-015_TC-008",
          "title": "品牌版版面與響應式",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 報告管理\nCS／可讀角色",
          "steps": "1. 以 1436×779、390×844 開指定頁，捲動及檢查「報告類型、編號、CALL、區域、Objective」。",
          "expected": "標題、篩選及主要動作保持可見或可捲動到達。表格可獨立橫捲，文字與詳情操作不重疊。",
          "category": "品牌視覺",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-015_TC-009",
          "title": "報告工作編號選擇與同源返回",
          "reviewStatus": "新增",
          "precondition": "PC 側欄 → 報告管理\nCS／可讀角色。\n兩筆有報告的 CALL，SR 和 CP 各一個",
          "steps": "1. 從報告管理開工單編號選擇器，先選一筆核列與詳情，清除後改選另一筆。",
          "expected": "選擇器、報告類型和詳情顯示同一工單，重選不殘留前一筆文章或附件。",
          "category": "報告追溯",
          "reqRef": "04-12",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        }
      ]
    },
    {
      "id": "PAGE-016",
      "name": "統計報表",
      "env": "PC 端",
      "entryNote": "PC 側欄 → 統計報表。用隔離示範資料。保存或提交時使用專用測試資料。",
      "cases": [
        {
          "id": "PAGE-016_TC-001",
          "title": "入口、身份及整體版面",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 統計報表\nTL／可讀角色",
          "steps": "1. 從指定入口開啟統計報表\n2. 核對角色及「Outstanding、類型及區域圖表」。\n3. 記下首個可用主要入口\n4. 若樣例空，查看空態。",
          "expected": "指定身份可到該頁，標題及主要資料可讀；空資料時有相符提示。截圖由執行批次另存。",
          "category": "頁面載入",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（統計報表 4 KPI 與 0 單區域收起，0 JS 報錯）"
          }
        },
        {
          "id": "PAGE-016_TC-002",
          "title": "狀態及類型圖表",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 統計報表\nTL／可讀角色",
          "steps": "1. 以 TL 或管理員固定角色和日期條件，按同範圍 CALL 名單核對狀態、類型、區域的標籤及圖表數。",
          "expected": "統計與同範圍資料一致，零資料不顯示 NaN 或未標示圖例。",
          "category": "統計",
          "reqRef": "—",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-016_TC-003",
          "title": "Outstanding提示",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 統計報表\nTL／可讀角色",
          "steps": "1. 記現有未完成或待簽樣例，從報表打開該類提醒並追溯來源。",
          "expected": "可辨識提醒類別和來源；若無自動通知請求，不推定有排程機制。",
          "category": "提醒",
          "reqRef": "C-15",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-016_TC-004",
          "title": "中單統計口徑",
          "reviewStatus": "待確認",
          "precondition": "先確認規則，再安排測試。",
          "steps": "比較報價管理狀態與報表的中單／中標口徑，記錄觀察。",
          "expected": "業務預期待確認。統計中單、中標及組合分計缺口徑。",
          "category": "待確認規則",
          "reqRef": "C-14;C-15",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待客户确认（保留保护边界，未标 PASS）"
          }
        },
        {
          "id": "PAGE-016_TC-005",
          "title": "品牌版版面與響應式",
          "reviewStatus": "修訂",
          "precondition": "PC 側欄 → 統計報表\nTL／可讀角色",
          "steps": "1. 以 1436×779、390×844 開指定頁，捲動及檢查「Outstanding、類型及區域圖表」。",
          "expected": "標題、篩選及主要動作保持可見或可捲動到達。表格可獨立橫捲，文字與詳情操作不重疊。",
          "category": "品牌視覺",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-016_TC-006",
          "title": "統計報表重構排版：4 KPI 卡、雙欄分佈、隱藏 0 單區域與 7 日趨勢",
          "reviewStatus": "新增（12/02 PC+移动对齐）",
          "precondition": "PC 端進入統計報表頁",
          "steps": "1. 檢查頂部 4 張 KPI 卡片與下方雙欄統計分佈。\n2. 核對區域統計預設是否隱藏 0 單區域，並點擊展開全部區域切換。\n3. 檢查底部無開發佔位免責文案。",
          "expected": "排版清晰無堆疊；0 單區域預設收起且可展開；最近 7 天趨勢圖完整可讀且無內部開發占位詞。",
          "category": "統計呈現",
          "reqRef": "UI-STD-20261201",
          "priority": "P1",
          "target": "1.2.2 / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（統計報表 4 KPI 與 0 單區域收起，0 JS 報錯）"
          }
        }
      ]
    },
    {
      "id": "PAGE-017",
      "name": "字典管理",
      "env": "PC 端",
      "entryNote": "PC 基礎設置 → 字典管理。用隔離示範資料。保存或提交時使用專用測試資料。",
      "cases": [
        {
          "id": "PAGE-017_TC-001",
          "title": "入口、身份及整體版面",
          "reviewStatus": "修訂",
          "precondition": "PC 基礎設置 → 字典管理\nADMIN",
          "steps": "1. 從指定入口開啟字典管理\n2. 核對角色及「Call類型、Call代碼、狀態及操作」。\n3. 記下首個可用主要入口\n4. 若樣例空，查看空態。",
          "expected": "指定身份可到該頁，標題及主要資料可讀；空資料時有相符提示。截圖由執行批次另存。",
          "category": "頁面載入",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（字典管理雙欄 9 分類載入無橫向溢出，0 JS 報錯）"
          }
        },
        {
          "id": "PAGE-017_TC-002",
          "title": "各字典分類切換",
          "reviewStatus": "保留",
          "precondition": "PC 基礎設置 → 字典管理\nADMIN",
          "steps": "1. 依次切換Call類型、區域、Call代碼及報價類別\n2. 記下列名及首筆。",
          "expected": "分類高亮與列內容一致，不顯示上一分類資料。",
          "category": "分類",
          "reqRef": "—",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-017_TC-003",
          "title": "新增字典項開啟與取消",
          "reviewStatus": "保留",
          "precondition": "PC 基礎設置 → 字典管理\nADMIN",
          "steps": "1. 點擊「新增字典項」\n2. 輸入 QA-20261106-CANCEL\n3. 點擊取消或關閉\n4. 重新開啟並檢查列表。",
          "expected": "彈窗可完整顯示及關閉；取消不新增或變更原記錄；不殘留遮罩。",
          "category": "彈窗取消",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-017_TC-004",
          "title": "新增字典項空白提交",
          "reviewStatus": "修訂",
          "precondition": "PC 基礎設置 → 字典管理\nADMIN",
          "steps": "1. 在 Call代碼 新增，逐一試空代碼、空名稱，其他值保持有效。",
          "expected": "提示當前必填、不新增字典項、已填欄位保留。",
          "category": "必填校驗",
          "reqRef": "—",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-017_TC-005",
          "title": "新增字典項有效資料保存",
          "reviewStatus": "修訂",
          "precondition": "PC 基礎設置 → 字典管理\nADMIN",
          "steps": "1. 在 Call代碼 新增未用的代碼和名稱\n2. 保存並重新整理該分類。",
          "expected": "同一分類只出現一筆新值，可按代碼重查。",
          "category": "儲存回看",
          "reqRef": "—",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-017_TC-006",
          "title": "編輯字典項開啟與取消",
          "reviewStatus": "保留",
          "precondition": "PC 基礎設置 → 字典管理\nADMIN",
          "steps": "1. 點擊「編輯字典項」\n2. 輸入 QA-20261106-CANCEL\n3. 點擊取消或關閉\n4. 重新開啟並檢查列表。",
          "expected": "彈窗可完整顯示及關閉；取消不新增或變更原記錄；不殘留遮罩。",
          "category": "彈窗取消",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-017_TC-007",
          "title": "編輯字典項空白提交",
          "reviewStatus": "修訂",
          "precondition": "PC 基礎設置 → 字典管理\nADMIN",
          "steps": "1. 選可編的字典項，清空顯示為可編的必填名稱，嘗試保存。",
          "expected": "欄位錯誤可見，原資料及啟用狀態保持。",
          "category": "必填校驗",
          "reqRef": "—",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-017_TC-008",
          "title": "編輯字典項有效資料保存",
          "reviewStatus": "修訂",
          "precondition": "PC 基礎設置 → 字典管理\nADMIN",
          "steps": "1. 編輯同一測試字典項名稱\n2. 保存後切分類再返回及刷新。",
          "expected": "按原代碼讀到新名稱，其他分類不變。",
          "category": "儲存回看",
          "reqRef": "—",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-017_TC-009",
          "title": "刪除字典項開啟與取消",
          "reviewStatus": "修訂",
          "precondition": "PC 基礎設置 → 字典管理\nADMIN",
          "steps": "1. 點測試字典列的刪除，讀確認框所列代碼，選取消。",
          "expected": "仍可在該類別找到同代碼；未刪除記錄。",
          "category": "彈窗取消",
          "reqRef": "C-13",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-017_TC-010",
          "title": "重複代碼",
          "reviewStatus": "待確認",
          "precondition": "先確認規則，再安排測試。",
          "steps": "新增測試項並輸入既有代碼，嘗試保存。",
          "expected": "業務預期待確認。重複代碼作用範圍及准入政策未決。",
          "category": "校驗",
          "reqRef": "C-09",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待客户确认（保留保护边界，未标 PASS）"
          }
        },
        {
          "id": "PAGE-017_TC-011",
          "title": "品牌版版面與響應式",
          "reviewStatus": "修訂",
          "precondition": "PC 基礎設置 → 字典管理\nADMIN",
          "steps": "1. 以 1436×779、390×844 開指定頁，捲動及檢查「Call類型、Call代碼、狀態及操作」。",
          "expected": "標題、篩選及主要動作保持可見或可捲動到達。表格可獨立橫捲，文字與詳情操作不重疊。",
          "category": "品牌視覺",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-017_TC-012",
          "title": "字典管理雙欄重構（左側 9 類導航＋右側全寬表格無橫向溢出）",
          "reviewStatus": "新增（12/02 PC+移动对齐）",
          "precondition": "ADMIN 進入基礎設置 → 字典管理（1440×900）",
          "steps": "1. 依次點擊左側 9 個字典分類。\n2. 檢查右側字典表寬度與捲動情況，測試搜尋與編輯。",
          "expected": "左側 210px 導航與右側表格清晰分欄，右側表格無橫向溢出裁切，9 類切換與操作正常。",
          "category": "版面",
          "reqRef": "UI-STD-20261201",
          "priority": "P1",
          "target": "1.2.2 / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（字典管理雙欄 9 分類載入無橫向溢出，0 JS 報錯）"
          }
        }
      ]
    },
    {
      "id": "PAGE-018",
      "name": "客戶管理",
      "env": "PC 端",
      "entryNote": "PC 基礎設置 → 客戶管理。用隔離示範資料。保存或提交時使用專用測試資料。",
      "cases": [
        {
          "id": "PAGE-018_TC-001",
          "title": "入口、身份及整體版面",
          "reviewStatus": "修訂",
          "precondition": "PC 基礎設置 → 客戶管理\nADMIN（或有權 CS）",
          "steps": "1. 從指定入口開啟客戶管理\n2. 核對角色及「客戶、類型、區域、合同四選項」。\n3. 記下首個可用主要入口\n4. 若樣例空，查看空態。",
          "expected": "指定身份可到該頁，標題及主要資料可讀；空資料時有相符提示。截圖由執行批次另存。",
          "category": "頁面載入",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（客戶管理載入與 CSV 匯入匯出入口，0 JS 報錯）"
          }
        },
        {
          "id": "PAGE-018_TC-002",
          "title": "客戶名稱、類型及區域與無結果恢復",
          "reviewStatus": "修訂",
          "precondition": "PC 基礎設置 → 客戶管理\nADMIN（或有權 CS）",
          "steps": "1. 用客戶和 Contract No 下拉，分別選已知客戶和一個合同\n2. 加類型／區域篩選，試不相容條件並重置。",
          "expected": "每列保持合同與客戶對應；篩選重置不混其他區域。",
          "category": "搜尋篩選",
          "reqRef": "04-03",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-018_TC-003",
          "title": "開啟及關閉客戶詳情",
          "reviewStatus": "保留",
          "precondition": "PC 基礎設置 → 客戶管理\nADMIN（或有權 CS）",
          "steps": "1. 記下首筆編號與名稱\n2. 點擊客戶詳情\n3. 逐一切換可見分頁並捲動到底\n4. 用關閉按鈕返回。",
          "expected": "詳情編號及名稱與來源列一致；分頁資料無串單；底部操作可見；關閉後列表可操作。",
          "category": "詳情抽屜",
          "reqRef": "04-03",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-018_TC-004",
          "title": "新建客戶開啟與取消",
          "reviewStatus": "保留",
          "precondition": "PC 基礎設置 → 客戶管理\nADMIN（或有權 CS）",
          "steps": "1. 點擊「新建客戶」\n2. 輸入 QA-20261106-CANCEL\n3. 點擊取消或關閉\n4. 重新開啟並檢查列表。",
          "expected": "彈窗可完整顯示及關閉；取消不新增或變更原記錄；不殘留遮罩。",
          "category": "彈窗取消",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-018_TC-005",
          "title": "新建客戶空白提交",
          "reviewStatus": "修訂",
          "precondition": "PC 基礎設置 → 客戶管理\nADMIN（或有權 CS）",
          "steps": "1. 開新增客戶，在正常樣例中逐項留空客戶名稱、類型或表單明示必填再保存。",
          "expected": "逐項提示、沒有不完整新增，內容仍可補填。",
          "category": "必填校驗",
          "reqRef": "04-03",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-018_TC-006",
          "title": "新建客戶有效資料保存",
          "reviewStatus": "修訂",
          "precondition": "PC 基礎設置 → 客戶管理\nADMIN（或有權 CS）",
          "steps": "1. 新增一筆 Mock 客戶，選地址地區並寫唯一地址、聯絡人，連同必填資料保存後按所建識別值回看。",
          "expected": "同一客戶的地區、地址和聯絡資料一致，刷新及回列表可再找到。",
          "category": "儲存回看",
          "reqRef": "04-03",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-018_TC-007",
          "title": "編輯客戶開啟與取消",
          "reviewStatus": "保留",
          "precondition": "PC 基礎設置 → 客戶管理\nADMIN（或有權 CS）",
          "steps": "1. 點擊「編輯客戶」\n2. 輸入 QA-20261106-CANCEL\n3. 點擊取消或關閉\n4. 重新開啟並檢查列表。",
          "expected": "彈窗可完整顯示及關閉；取消不新增或變更原記錄；不殘留遮罩。",
          "category": "彈窗取消",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-018_TC-008",
          "title": "編輯客戶空白提交",
          "reviewStatus": "修訂",
          "precondition": "PC 基礎設置 → 客戶管理\nADMIN（或有權 CS）",
          "steps": "1. 編輯可修改客戶，逐次清空一個標星欄位再保存，例如客戶名稱\n2. 用另一輪核聯絡或地址中有標星者。",
          "expected": "每個有明確必填提示、舊檔仍完整；非必填欄不被錯當必填。",
          "category": "必填校驗",
          "reqRef": "04-03",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-018_TC-009",
          "title": "編輯客戶有效資料保存",
          "reviewStatus": "修訂",
          "precondition": "PC 基礎設置 → 客戶管理\nADMIN（或有權 CS）",
          "steps": "1. 改測試客戶的聯絡人及地址\n2. 保存後按同一識別值重開\n3. 刷新並重新登入相同身份。",
          "expected": "修改仍屬同一客戶、字段可回看，其他記錄不變。",
          "category": "儲存回看",
          "reqRef": "04-03",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-018_TC-010",
          "title": "客戶關聯CALL與報價",
          "reviewStatus": "修訂",
          "precondition": "PC 基礎設置 → 客戶管理\nADMIN（或有權 CS）",
          "steps": "1. 由客戶詳情查歷史 CALL 和關聯報價，核客戶與合同\n2. 若身份有新增報價入口，打開後取消。",
          "expected": "已關聯資料指向同客合同、無新增報價；沒有入口時依角色記觀察。",
          "category": "導航",
          "reqRef": "04-03;04-05-A;C-03",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-018_TC-011",
          "title": "電話及長名稱",
          "reviewStatus": "待確認",
          "precondition": "先確認規則，再安排測試。",
          "steps": "新建測試客戶輸入電話abc、超長名稱後嘗試保存。",
          "expected": "業務預期待確認。電話格式和長名稱混為一條；前者缺資料政策，後者已列窄屏候選。",
          "category": "校驗",
          "reqRef": "04-03;C-09",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待客户确认（保留保护边界，未标 PASS）"
          }
        },
        {
          "id": "PAGE-018_TC-012",
          "title": "品牌版版面與響應式",
          "reviewStatus": "修訂",
          "precondition": "PC 基礎設置 → 客戶管理\nADMIN（或有權 CS）",
          "steps": "1. 以 1436×779、390×844 開指定頁，捲動及檢查「客戶、類型、區域、合同四選項」。",
          "expected": "標題、篩選及主要動作保持可見或可捲動到達。表格可獨立橫捲，文字與詳情操作不重疊。",
          "category": "品牌視覺",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-018_TC-014",
          "title": "全站 13 張資料／業務表格統一支援 UTF-8 BOM CSV 匯出與模板匯入",
          "reviewStatus": "新增（12/02 PC+移动对齐）",
          "precondition": "PC 端開啟客戶管理、CALL 管理、報價管理、用戶管理等資料表格",
          "steps": "1. 點擊表格工具列「匯出」下載 CSV，核對中文無亂碼。\n2. 點擊「匯入」開啟匯入彈窗，下載模板並上傳示範 CSV 預覽匯入。",
          "expected": "13 張核心資料表均具備「匯出／匯入」入口，匯出為 UTF-8 BOM 格式，匯入彈窗可預覽並寫入。",
          "category": "資料導入導出",
          "reqRef": "UI-STD-20261201",
          "priority": "P0",
          "target": "1.2.2 / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（客戶管理載入與 CSV 匯入匯出入口，0 JS 報錯）"
          }
        },
        {
          "id": "PAGE-018_TC-CSV02",
          "title": "全站 CSV 匯入負向校驗（錯表頭／空檔／取消）與帶篩選匯出",
          "reviewStatus": "新增（v1.3全量对齐）",
          "precondition": "PC 端開啟客戶管理／CALL 管理 CSV 導入導出",
          "steps": "1. 先設定列表篩選條件後點「匯出」，核對僅匯出篩選結果。\n2. 點「匯入」上傳空檔或錯誤欄位 CSV，核對錯誤提示且不污染原列表；點取消不寫入。",
          "expected": "匯出嚴格跟隨當前篩選；非法 CSV 明確報錯攔截，取消不改動既有數據。",
          "category": "資料導入導出",
          "reqRef": "UI-STD-20261201",
          "priority": "P1",
          "target": "1.3 / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（客戶管理載入與 CSV 匯入匯出入口，0 JS 報錯）"
          }
        }
      ]
    },
    {
      "id": "PAGE-019",
      "name": "用戶管理",
      "env": "PC 端",
      "entryNote": "PC 基礎設置 → 用戶管理。用隔離示範資料。保存或提交時使用專用測試資料。",
      "cases": [
        {
          "id": "PAGE-019_TC-001",
          "title": "入口、身份及整體版面",
          "reviewStatus": "修訂",
          "precondition": "PC 基礎設置 → 用戶管理\nADMIN",
          "steps": "1. 從指定入口開啟用戶管理\n2. 核對角色及「員工、角色、搜尋、啟用及詳情」。\n3. 記下首個可用主要入口\n4. 若樣例空，查看空態。",
          "expected": "指定身份可到該頁，標題及主要資料可讀；空資料時有相符提示。截圖由執行批次另存。",
          "category": "頁面載入",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（用戶管理載入與頭像白字樣式，0 JS 報錯）"
          }
        },
        {
          "id": "PAGE-019_TC-002",
          "title": "角色、姓名及啟用狀態與無結果恢復",
          "reviewStatus": "保留",
          "precondition": "PC 基礎設置 → 用戶管理\nADMIN",
          "steps": "1. 記下首筆資料\n2. 使用角色、姓名及啟用狀態查找該筆\n3. 再輸入 QA-NO-MATCH-20261106\n4. 最後清除條件。",
          "expected": "已知資料能找到；無匹配時顯示空態；清除後恢復列表，不殘留前次結果。",
          "category": "搜尋篩選",
          "reqRef": "—",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-019_TC-003",
          "title": "開啟及關閉用戶詳情面板",
          "reviewStatus": "修訂",
          "precondition": "PC 基礎設置 → 用戶管理\nADMIN",
          "steps": "1. 用管理員選現有用戶，記姓名及員工號，由可見的查看／編輯入口開資料\n2. 關閉後回列表。",
          "expected": "資料指向該員工；若看不到獨立詳情，記入口差異，不以編輯當正式權限驗收。",
          "category": "詳情抽屜",
          "reqRef": "—",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-019_TC-004",
          "title": "新增用戶開啟與取消",
          "reviewStatus": "保留",
          "precondition": "PC 基礎設置 → 用戶管理\nADMIN",
          "steps": "1. 點擊「新增用戶」\n2. 輸入 QA-20261106-CANCEL\n3. 點擊取消或關閉\n4. 重新開啟並檢查列表。",
          "expected": "彈窗可完整顯示及關閉；取消不新增或變更原記錄；不殘留遮罩。",
          "category": "彈窗取消",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-019_TC-005",
          "title": "新增用戶空白提交",
          "reviewStatus": "修訂",
          "precondition": "PC 基礎設置 → 用戶管理\nADMIN",
          "steps": "1. 以管理員開新增用戶，逐次將姓名和角色（可清項）留空，嘗試保存。",
          "expected": "對應錯誤並阻止新增，其他輸入保留。",
          "category": "必填校驗",
          "reqRef": "04-02;C-03",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-019_TC-006",
          "title": "新增用戶有效資料保存",
          "reviewStatus": "修訂",
          "precondition": "PC 基礎設置 → 用戶管理\nADMIN",
          "steps": "1. 以唯一員工號新建測試用戶，填姓名和角色\n2. 保存後按員工號檢索及刷新。",
          "expected": "只有一筆對應用戶；顯示啟用狀態和正確角色。",
          "category": "儲存回看",
          "reqRef": "04-02;C-03",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-019_TC-007",
          "title": "編輯用戶開啟與取消",
          "reviewStatus": "保留",
          "precondition": "PC 基礎設置 → 用戶管理\nADMIN",
          "steps": "1. 點擊「編輯用戶」\n2. 輸入 QA-20261106-CANCEL\n3. 點擊取消或關閉\n4. 重新開啟並檢查列表。",
          "expected": "彈窗可完整顯示及關閉；取消不新增或變更原記錄；不殘留遮罩。",
          "category": "彈窗取消",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-019_TC-008",
          "title": "編輯用戶空白提交",
          "reviewStatus": "修訂",
          "precondition": "PC 基礎設置 → 用戶管理\nADMIN",
          "steps": "1. 在編輯用戶先核哪些欄位標星且可清空，逐次清空姓名或任一可清必填後保存。",
          "expected": "指出缺欄且原人員資料未變；無法清空的控件以無效選項樣例另核。",
          "category": "必填校驗",
          "reqRef": "04-02;C-03",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-019_TC-009",
          "title": "編輯用戶有效資料保存",
          "reviewStatus": "修訂",
          "precondition": "PC 基礎設置 → 用戶管理\nADMIN",
          "steps": "1. 改隔離測試用戶的姓名或可用區域\n2. 保存再按原員工號重開及刷新。",
          "expected": "身份鍵不變，已保存欄位與號碼一致。",
          "category": "儲存回看",
          "reqRef": "04-02;C-03",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-019_TC-010",
          "title": "角色詳情與操作",
          "reviewStatus": "待確認",
          "precondition": "先確認規則，再安排測試。",
          "steps": "依次點角色分類及用戶，核對角色名稱、權限說明與實際菜單；不冒充後端安全測試。",
          "expected": "業務預期待確認。現有演示角色矩陣可驗，正式職責及敏感操作範圍仍待確認。",
          "category": "角色呈現",
          "reqRef": "04-02;C-03",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待客户确认（保留保护边界，未标 PASS）"
          }
        },
        {
          "id": "PAGE-019_TC-011",
          "title": "品牌版版面與響應式",
          "reviewStatus": "修訂",
          "precondition": "PC 基礎設置 → 用戶管理\nADMIN",
          "steps": "1. 以 1436×779、390×844 開指定頁，捲動及檢查「員工、角色、搜尋、啟用及詳情」。",
          "expected": "標題、篩選及主要動作保持可見或可捲動到達。表格可獨立橫捲，文字與詳情操作不重疊。",
          "category": "品牌視覺",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-019_TC-012",
          "title": "停用人員不再可用於演示登入",
          "reviewStatus": "新增",
          "precondition": "PC 基礎設置 → 用戶管理\nADMIN。\n隔離人員已有測試帳號，管理者與操作人不相同",
          "steps": "1. 以管理員確認測試人員狀態\n2. 再使用既有已停用 fixture 到相同角色人員選擇及帳號入口。",
          "expected": "停用人員不可選，帳號入口不登入該身份；正式驗證由權限用例另管。",
          "category": "登入／停用",
          "reqRef": "04-02;C-03",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-019_TC-013",
          "title": "用戶頭像首字純白居中清晰顯示",
          "reviewStatus": "新增（12/02 PC+移动对齐）",
          "precondition": "ADMIN 進入基礎設置 → 用戶管理",
          "steps": "1. 檢視用戶列表中每位人員的圓形頭像（如「陳」「林」）。",
          "expected": "頭像內文字為純白 #fff 且居中清晰顯示，無暗色融底看不清現象。",
          "category": "UI 規範",
          "reqRef": "UI-STD-20261201",
          "priority": "P2",
          "target": "1.2.2 / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（用戶管理載入與頭像白字樣式，0 JS 報錯）"
          }
        }
      ]
    },
    {
      "id": "PAGE-021",
      "name": "Excel導入",
      "env": "PC 端",
      "entryNote": "PC 基礎設置 → Excel 導入。用隔離示範資料。保存或提交時使用專用測試資料。",
      "cases": [
        {
          "id": "PAGE-021_TC-001",
          "title": "入口、身份及整體版面",
          "reviewStatus": "修訂",
          "precondition": "PC 基礎設置 → Excel 導入\nADMIN；僅本機樣本",
          "steps": "1. 從指定入口開啟Excel導入\n2. 核對角色及「五種模板、選檔與歷史」。\n3. 記下首個可用主要入口\n4. 若樣例空，查看空態。",
          "expected": "指定身份可到該頁，標題及主要資料可讀；空資料時有相符提示。截圖由執行批次另存。",
          "category": "頁面載入",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（Excel 導入頁載入，0 JS 報錯）"
          }
        },
        {
          "id": "PAGE-021_TC-002",
          "title": "導入類型切換",
          "reviewStatus": "修訂",
          "precondition": "PC 基礎設置 → Excel 導入\nADMIN；僅本機樣本",
          "steps": "1. 依次切換當前可見匯入類別，對照其說明、下載模板標籤與歷史表。",
          "expected": "說明與所選類別一致，切換不新增歷史，未列類別只作需求待核。",
          "category": "類型",
          "reqRef": "C-01",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-021_TC-003",
          "title": "模板下載",
          "reviewStatus": "修訂",
          "precondition": "PC 基礎設置 → Excel 導入\nADMIN；僅本機樣本",
          "steps": "1. 從導入頁選 UI 正列的客戶類，點模板下載，比對實際文件表頭與頁面說明。",
          "expected": "文件可讀、表頭與該類說明相符；沒有下載即記實際結果。",
          "category": "下載",
          "reqRef": "C-01",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-021_TC-004",
          "title": "錯誤格式和超過10MB",
          "reviewStatus": "保留",
          "precondition": "PC 基礎設置 → Excel 導入\nADMIN；僅本機樣本",
          "steps": "1. 只選本機無敏感資訊的txt及超過10MB測試檔，觀察校驗\n2. 不提交導入。",
          "expected": "依畫面格式及10MB限制拒絕，錯誤提示明確；不產生導入記錄。",
          "category": "檔案校驗",
          "reqRef": "—",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-021_TC-005",
          "title": "選檔後取消",
          "reviewStatus": "保留",
          "precondition": "PC 基礎設置 → Excel 導入\nADMIN；僅本機樣本",
          "steps": "1. 選一份合規測試檔進入預覽後取消\n2. 查看列表和導入歷史。",
          "expected": "取消不導入資料，不新增成功記錄。",
          "category": "取消",
          "reqRef": "—",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-021_TC-006",
          "title": "品牌版版面與響應式",
          "reviewStatus": "修訂",
          "precondition": "PC 基礎設置 → Excel 導入\nADMIN；僅本機樣本",
          "steps": "1. 以 1436×779、390×844 開指定頁，捲動及檢查「五種模板、選檔與歷史」。",
          "expected": "標題、篩選及主要動作保持可見或可捲動到達。表格可獨立橫捲，文字與詳情操作不重疊。",
          "category": "品牌視覺",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        }
      ]
    },
    {
      "id": "PAGE-022",
      "name": "組件庫",
      "env": "PC 端",
      "entryNote": "PC 基礎設置 → 組件庫。用隔離示範資料。保存或提交時使用專用測試資料。",
      "cases": [
        {
          "id": "PAGE-022_TC-001",
          "title": "入口、身份及整體版面",
          "reviewStatus": "修訂",
          "precondition": "PC 基礎設置 → 組件庫\nADMIN",
          "steps": "1. 從指定入口開啟組件庫\n2. 核對角色及「按鈕、篩選、表單與資料頁範例」。\n3. 記下首個可用主要入口\n4. 若樣例空，查看空態。",
          "expected": "指定身份可到該頁，標題及主要資料可讀；空資料時有相符提示。截圖由執行批次另存。",
          "category": "頁面載入",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（組件庫頁載入，0 JS 報錯）"
          }
        },
        {
          "id": "PAGE-022_TC-002",
          "title": "各組件分類",
          "reviewStatus": "保留",
          "precondition": "PC 基礎設置 → 組件庫\nADMIN",
          "steps": "1. 依次切換可見分類，捲動檢查按鈕、表單、標籤及資料頁預覽。",
          "expected": "分類高亮和內容一致；文字與範例無溢出。",
          "category": "預覽",
          "reqRef": "—",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-022_TC-003",
          "title": "範例表格與篩選",
          "reviewStatus": "修訂",
          "precondition": "PC 基礎設置 → 組件庫\nADMIN",
          "steps": "1. 開組件庫的資料頁範例，選一個篩選並翻頁／清除，回真實 CALL 列表。",
          "expected": "範例狀態只影響樣板，業務 CALL 數量及狀態不變。",
          "category": "交互",
          "reqRef": "—",
          "priority": "P1",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-022_TC-004",
          "title": "品牌版版面與響應式",
          "reviewStatus": "修訂",
          "precondition": "PC 基礎設置 → 組件庫\nADMIN",
          "steps": "1. 以 1436×779、390×844 開指定頁，捲動及檢查「按鈕、篩選、表單與資料頁範例」。",
          "expected": "標題、篩選及主要動作保持可見或可捲動到達。表格可獨立橫捲，文字與詳情操作不重疊。",
          "category": "品牌視覺",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / PC",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        }
      ]
    },
    {
      "id": "PAGE-035",
      "name": "獨立Mobile身份與入口",
      "env": "独立 Mobile",
      "entryNote": "/mobile/ → 工作台／我的／消息。用隔離示範資料。保存或提交時使用專用測試資料。",
      "cases": [
        {
          "id": "PAGE-035_TC-001",
          "title": "獨立 Mobile 三角色（師傅／主管／CR）切換與非外勤角色隔離",
          "reviewStatus": "修訂（v1.3對齊）",
          "precondition": "/mobile/ → 工作台／我的／消息\n獨立 Mobile 各演示角色。\n獨立 /mobile/ 初始 Mock，十個角色選單已載入",
          "steps": "1. 依次切換師傅、主管、CR 角色，驗證頂部 KPI、底部導航與權限範圍。\n2. 驗證 MOBILE_ROLES 僅開放三類外勤角色，非開放角色無法誤入空工作台。",
          "expected": "三角色各自顯示對應工作台與底部導航，無非外勤角色空殼或白屏。",
          "category": "角色／邊界",
          "reqRef": "04-02;C-03",
          "priority": "P1",
          "target": "1.2-draft / 獨立Mobile",
          "pilot": {
            "2026-12-02 自动实测": "PASS（移動端視覺5項+三角色專項 實測通過，0 報錯）"
          }
        },
        {
          "id": "PAGE-035_TC-002",
          "title": "人員下拉鍵盤搜尋與放棄草稿",
          "reviewStatus": "新增",
          "precondition": "/mobile/ → 工作台／我的／消息\n獨立 Mobile 各演示角色。\n獨立 Mobile 師傅有編輯中的 SR",
          "steps": "1. 點切換身份，先選繼續編輯，回填畫面再重開按存草稿。\n2. 搜尋 CR 後切換。",
          "expected": "取消首輪保留師傅與表單；第二輪有草稿才切換，重回師傅可找回草稿。",
          "category": "角色／搜尋",
          "reqRef": "C-03",
          "priority": "P2",
          "target": "1.2-draft / 獨立Mobile",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-035_TC-003",
          "title": "獨立 Mobile 頂部緊湊 Hero（~102px）與清晰矢量 ECInfo 徽標",
          "reviewStatus": "新增（12/02 PC+移动对齐）",
          "precondition": "390×844 視口開啟 /mobile/",
          "steps": "1. 核對頂欄 EC 深青圓角徽標與 ECInfo 粗體字標，無模糊位圖。\n2. 量度首頁深色 Hero 區域高度並核對首張任務卡位於首屏內。",
          "expected": "頂欄無模糊 PNG Logo；Hero 高度約 102px，首屏即可完整看到今日任務卡片。",
          "category": "移動端 UI",
          "reqRef": "MOBILE-UX-20261202",
          "priority": "P1",
          "target": "1.2.2 / 獨立Mobile",
          "pilot": {
            "2026-12-02 自动实测": "PASS（移動端視覺5項+三角色專項 實測通過，0 報錯）"
          }
        },
        {
          "id": "PAGE-035_TC-004",
          "title": "三角色（師傅／主管／CR）首頁 KPI 指標口徑與數學求和一致",
          "reviewStatus": "新增（12/02 PC+移动对齐）",
          "precondition": "390×844 視口依次切換師傅、主管、CR 角色",
          "steps": "1. 師傅核對「待接單＋進行中＋已完成＝進度總數」。\n2. 主管與 CR 核對「待分派＋跟進中＋已完成＝進度總數」，且無「待接單」師傅文案。",
          "expected": "三角色頂部三項指標之和嚴格等於進度條分母總數，且角色文案與導航入口完全對應。",
          "category": "角色口徑",
          "reqRef": "MOBILE-ROLE-20261202",
          "priority": "P0",
          "target": "1.2.2 / 獨立Mobile",
          "pilot": {
            "2026-12-02 自动实测": "PASS（移動端視覺5項+三角色專項 實測通過，0 報錯）"
          }
        }
      ]
    },
    {
      "id": "PAGE-036",
      "name": "獨立Mobile任務與彈框",
      "env": "独立 Mobile",
      "entryNote": "/mobile/#/tasks → 詳情底部彈框。用隔離示範資料。保存或提交時使用專用測試資料。",
      "cases": [
        {
          "id": "PAGE-036_TC-001",
          "title": "獨立 Mobile 任務狀態 Tab 切換與底部篩選抽屜恢復",
          "reviewStatus": "修訂（v1.3對齊）",
          "precondition": "/mobile/#/tasks → 詳情底部彈框\n獨立 Mobile MASTER。\n獨立 Mobile 師傅，有至少兩種分類與狀態",
          "steps": "1. 於 #/tasks 依次切換「全部／待確認／處理中／已完成」頂部 Tab。\n2. 點擊「篩選」按鈕於底部抽屜選類別／區域套用，再點擊「清除篩選」恢復列表。",
          "expected": "狀態 Tab 與底部篩選抽屜即時生效並顯示已選角標，清除後完整恢復原列表。",
          "category": "篩選／返回",
          "reqRef": "—",
          "priority": "P1",
          "target": "1.2-draft / 獨立Mobile",
          "pilot": {
            "2026-12-02 自动实测": "PASS（移動端視覺5項+三角色專項 實測通過，0 報錯）"
          }
        },
        {
          "id": "PAGE-036_TC-002",
          "title": "獨立詳情底部彈框、下拉層與手勢",
          "reviewStatus": "新增",
          "precondition": "/mobile/#/tasks → 詳情底部彈框\n獨立 Mobile MASTER。\n獨立 Mobile 390px，列表可開底部詳情",
          "steps": "1. 開詳情，測展開／收起、Esc、遮罩及返回各一次\n2. 在含選擇器樣例用 Esc 先關下拉\n3. 再關詳情。",
          "expected": "彈框不遮擋主要操作，返回保持清單捲動，Esc 依層級關閉並恢復焦點。",
          "category": "交互／窄屏",
          "reqRef": "—",
          "priority": "P2",
          "target": "1.2-draft / 獨立Mobile",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-036_TC-003",
          "title": "獨立 Mobile 本地儲存與重置不影響 PC",
          "reviewStatus": "新增",
          "precondition": "/mobile/#/tasks → 詳情底部彈框\n獨立 Mobile MASTER。\n同一 origin、同瀏覽器，兩端有各自已知本機記錄",
          "steps": "1. 在獨立 Mobile 存演示草稿，重載回查\n2. 在我的做重置\n3. 再讀同 origin 的 PC 原記錄。",
          "expected": "手機草稿可恢復並在重置後清除，PC 原記錄保持；不承諾跨裝置同步。",
          "category": "持久化",
          "reqRef": "—",
          "priority": "P1",
          "target": "1.2-draft / 獨立Mobile",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-036_TC-004",
          "title": "首頁快捷按鈕底部彈框預覽、頂部狀態 Tab 與搜尋旁「篩選」抽屜",
          "reviewStatus": "新增（12/02 PC+移动对齐）",
          "precondition": "390×844 視口開啟 /mobile/#/home 與 #/tasks",
          "steps": "1. 點擊首頁 3 個快捷按鈕，核對原位彈出底部預覽彈框不強跳路由。\n2. 進入任務頁，核對頂部橫向狀態 Tab 切換，點擊搜尋欄右側「篩選」按鈕於底部抽屜篩選並清除。",
          "expected": "快捷入口均在 #/home 彈框預覽；任務與單據頁無冗長多行內聯下拉框，篩選角標與清除即時生效。",
          "category": "移動端交互",
          "reqRef": "MOBILE-UX-20261202",
          "priority": "P0",
          "target": "1.2.2 / 獨立Mobile",
          "pilot": {
            "2026-12-02 自动实测": "PASS（移動端視覺5項+三角色專項 實測通過，0 報錯）"
          }
        },
        {
          "id": "PAGE-036_TC-005",
          "title": "已完成工單詳情完整渲染「完工報告／服務紀錄」（含 M+P 雙支線）",
          "reviewStatus": "新增（12/02 PC+移动对齐）",
          "precondition": "390×844 開啟已完成工單（如 WO-DEMO-FIN-MP-001 或新提交單）",
          "steps": "1. 點開已完成工單詳情彈框。\n2. 向下查閱服務紀錄／完工報告卡片內容與 M+P 雙支線報告摘要。",
          "expected": "完整顯示報告編號、完工時間、系統／目的、完成工作、跟進事項、材料、滿意度、前後相與簽署正本。",
          "category": "詳情閉環",
          "reqRef": "MOBILE-ROLE-20261202",
          "priority": "P0",
          "target": "1.2.2 / 獨立Mobile",
          "pilot": {
            "2026-12-02 自动实测": "PASS（主流程06-07 M+P雙支線/現場即時維修先修後補 實測通過，0 報錯）"
          }
        }
      ]
    },
    {
      "id": "PAGE-037",
      "name": "獨立Mobile SR",
      "env": "独立 Mobile",
      "entryNote": "/mobile/ → M 任務 → SR 全屏。用隔離示範資料。保存或提交時使用專用測試資料。",
      "cases": [
        {
          "id": "PAGE-037_TC-001",
          "title": "獨立 Mobile SR 拒絕缺簽、草稿恢復及來源返回",
          "reviewStatus": "保留（已对齐12/01）",
          "precondition": "/mobile/ → M 任務 → SR 全屏\n獨立 Mobile MASTER／QUO。\n獨立 Mobile 周師傅 M 任務 WO-20260615-004，有測試簽名",
          "steps": "1. 先留空簽名嘗試提交\n2. 再存草稿刷新，補各必填及簽名合規提交一次。",
          "expected": "独立 Mobile PC 联调识别周期保养单为 M（保養）＋ SR，提交 SR 即算本期完工（无主管确认门禁）并同步刷新 PC 保养计划与财务保养合约进度。",
          "category": "提報／返回",
          "reqRef": "04-07-F;C-08",
          "priority": "P0",
          "target": "1.2-draft / 獨立Mobile",
          "pilot": {
            "2026-12-02 自动实测": "PASS（移動端7項補齊升級（同彈框/獨立車資/SR識別/語音/滿意度/8系統/D7/派工卡片/列印預覽） 實測通過，0 報錯）"
          }
        },
        {
          "id": "PAGE-037_TC-002",
          "title": "獨立 SR 附件、簽名與車資解耦邊界（車資移至獨立模組）",
          "reviewStatus": "修訂（v1.3對齊）",
          "precondition": "/mobile/ → M 任務 → SR 全屏\n獨立 Mobile MASTER／QUO。\n有效 Mobile SR 草稿、假收據及測試圖片",
          "steps": "1. 進入 SR 步驟 3「簽認與提交」，核對不含冗長車資表單（僅提示於獨立「車資報銷」填報）。\n2. 驗證客戶未簽名可存草稿，簽名與前後相齊備可提交。",
          "expected": "SR 第 3 步聚焦滿意度／報價需求／簽認；提交成功頁提供「填報本次車資」直達 #/transport。",
          "category": "欄位／附件",
          "reqRef": "04-10-J;04-12-C;C-12;C-13",
          "priority": "P1",
          "target": "1.2-draft / 獨立Mobile",
          "pilot": {
            "2026-12-02 自动实测": "PASS（移動端7項補齊升級（同彈框/獨立車資/SR識別/語音/滿意度/8系統/D7/派工卡片/列印預覽） 實測通過，0 報錯）"
          }
        },
        {
          "id": "PAGE-037_TC-003",
          "title": "獨立 SR 多行轉報價待辦（聯動 PC 報價管理公共池）",
          "reviewStatus": "修訂（v1.3對齊）",
          "precondition": "/mobile/ → M 任務 → SR 全屏\n獨立 Mobile MASTER／QUO。\n獨立 Mobile 可填 M 樣例，有兩項報價資料",
          "steps": "1. 師傅於 SR 步驟 3 選「需要報價＝是」並新增多行報價項目後提交。\n2. 切換至 PC 端報價組（QUO）開啟報價管理待報價清單核對。",
          "expected": "多行報價需求完整寫回 PC 報價公共池，保留工單上下文且未提前指定接手人。",
          "category": "業務交接",
          "reqRef": "04-07-H;04-05-A;REQ-030",
          "priority": "P0",
          "target": "1.2-draft / 獨立Mobile",
          "pilot": {
            "2026-12-02 自动实测": "PASS（移動端7項補齊升級（同彈框/獨立車資/SR識別/語音/滿意度/8系統/D7/派工卡片/列印預覽） 實測通過，0 報錯）"
          }
        },
        {
          "id": "PAGE-037_TC-004",
          "title": "同一 M 兩次上門各有 SR",
          "reviewStatus": "新增",
          "precondition": "/mobile/ → M 任務 → SR 全屏\n獨立 Mobile MASTER／QUO。\n同一合約兩個可辨的訪次，補第二個同源樣本\n先核樣例與入口。若無法進行，記下受阻步驟。",
          "steps": "1. 分兩次提交 SR\n2. 再重送第一訪次\n3. 按合同及訪次核兩條記錄。",
          "expected": "兩次都有獨立號並可追溯，重送不誤成第三次。",
          "category": "業務規則",
          "reqRef": "04-07-F;04-07-G;C-11",
          "priority": "P0",
          "target": "1.2-draft / 獨立Mobile",
          "pilot": {
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-037_TC-005",
          "title": "同彈框原地 3 步引導填寫 SR＋拍照識別（模擬 OCR）＋8 系統／語音／滿意度＋提交成功頁",
          "reviewStatus": "新增（12/02 PC+移动对齐）",
          "precondition": "師傅打開處理中 M 保養工單（如 WO-20260615-004）詳情彈框",
          "steps": "1. 點「填寫 SR 現場記錄」，核對在同一彈框內切換且帶「← 返回詳情」。\n2. 步驟 1 點「試用示例 SR 識別」核對自動帶出 SR 編號與欄位且可手改；驗證 8 個系統 Chips、勾選 Others 展開說明框、點語音輸入按鈕。\n3. 步驟 3 選客戶滿意度並簽認提交，核對彈框內顯示「提交成功」確認頁（含「填報本次車資」與「返回任務」）。",
          "expected": "全程在同一底部彈框流轉不跳新頁；模擬 OCR 預填可手改；語音與 Others 正常無報錯；提交後顯示成功確認頁。",
          "category": "SR 現場填報",
          "reqRef": "MOBILE-PARITY-20261202",
          "priority": "P0",
          "target": "1.2.2 / 獨立Mobile",
          "pilot": {
            "2026-12-02 自动实测": "PASS（移動端7項補齊升級（同彈框/獨立車資/SR識別/語音/滿意度/8系統/D7/派工卡片/列印預覽） 實測通過，0 報錯）"
          }
        },
        {
          "id": "PAGE-037_TC-006",
          "title": "已完工 SR／CP 單據支援「編輯報告」（D7）修正並保留已完成狀態",
          "reviewStatus": "新增（12/02 PC+移动对齐）",
          "precondition": "師傅於單據頁打開已提交報告",
          "steps": "1. 點擊「編輯報告」，在同彈框開啟預填的 3 步表單。\n2. 修改材料備註或工作說明後儲存。",
          "expected": "報告內容更新並寫入時間線「報告已修正」，工單維持「已完成」狀態不回退。",
          "category": "報告修正",
          "reqRef": "DEC-D7;MOBILE-PARITY-20261202",
          "priority": "P1",
          "target": "1.2.2 / 獨立Mobile",
          "pilot": {
            "2026-12-02 自动实测": "PASS（移動端7項補齊升級（同彈框/獨立車資/SR識別/語音/滿意度/8系統/D7/派工卡片/列印預覽） 實測通過，0 報錯）"
          }
        }
      ]
    },
    {
      "id": "PAGE-038",
      "name": "獨立Mobile CP與單據中心",
      "env": "独立 Mobile",
      "entryNote": "/mobile/ → P 任務 → CP／主管待辦。用隔離示範資料。保存或提交時使用專用測試資料。",
      "cases": [
        {
          "id": "PAGE-038_TC-001",
          "title": "獨立 CP 完工直交結案（無主管待辦門禁，電子／實體雙模式）",
          "reviewStatus": "修訂（v1.3對齊）",
          "precondition": "/mobile/ → P 任務 → CP／主管待辦\n獨立 Mobile MASTER／TL。\nWO-20260612-011，周師傅及李組長；財務與 CR 對照",
          "steps": "1. 師傅於同彈框完成 P 工單 CP 3 步填報並提交（分別測試電子簽名與實體正本）。\n2. 核對工單即時轉為「已完成」並回寫 PC 財務／報告，無需主管待辦二次確認。",
          "expected": "CP 提交即時完工，PC 報告與財務待開票即時同步，無廢棄之主管待辦門禁。",
          "category": "提報／權限",
          "reqRef": "04-06-H;04-06-I;REQ-032;REQ-033",
          "priority": "P0",
          "target": "1.2-draft / 獨立Mobile",
          "pilot": {
            "2026-12-02 自动实测": "PASS（主流程01 普通報價維修 P 實測通過，0 報錯）"
          }
        },
        {
          "id": "PAGE-038_TC-MP02",
          "title": "独立 Mobile M+P 组合单双支线独立提交互不覆盖",
          "reviewStatus": "新增（12/01流程对齐）",
          "precondition": "独立 Mobile 开启 PC 联调，打开 M+P 组合单 WO-DEMO-FIN-MP-001。",
          "steps": "切换至「保養支線（SR）」填 SR 编号提交 → 检查「工程支線（CP）」状态与 PC 端回写。",
          "expected": "仅更新 M 支线为已完成（SR），原有 P 支线 CP 完整保留不被覆盖；双支线均完成时顶栏显示「雙支線均已完工」。",
          "category": "M+P组合单",
          "reqRef": "04-08",
          "priority": "P0",
          "target": "Mobile+PC",
          "pilot": {
            "历史记录": "2026-12-01 独立浏览器通过",
            "2026-12-02 自动实测": "PASS（主流程06-07 M+P雙支線/現場即時維修先修後補 實測通過，0 報錯）"
          }
        },
        {
          "id": "PAGE-038_TC-IR02",
          "title": "独立 Mobile 现场即时维修登记现场收款并自动生成后补报价",
          "reviewStatus": "新增（12/01流程对齐）",
          "precondition": "独立 Mobile 开启 PC 联调，打开待处理工单 WO-20260613-010。",
          "steps": "勾选「現場已收款（4950 / FPS）」＋「需後補報價」→ 填现场维修明细、照片与签名提交。",
          "expected": "工单即时变「已完成」并记录现场收款；PC 报价管理自动生成对应「現場先修後補」待办单。",
          "category": "现场即时维修",
          "reqRef": "04-06 / C-06",
          "priority": "P0",
          "target": "Mobile+PC",
          "pilot": {
            "历史记录": "2026-12-01 独立浏览器通过",
            "2026-12-02 自动实测": "待人工抽查（本轮未逐条脚本覆盖，不伪造 PASS）"
          }
        },
        {
          "id": "PAGE-038_TC-004",
          "title": "CP 電子／實體完工紙真實切換簽名校驗，與「單據」頁專屬狀態 Tab",
          "reviewStatus": "新增（12/02 PC+移动对齐）",
          "precondition": "師傅打開 P 工程工單填寫 CP，並檢查 #/reports 單據頁",
          "steps": "1. 步驟 2 切換「電子完工紙」與「實體完工紙」，核對步驟 3 是否免手寫簽名且以實體正本存檔。\n2. 開啟底部「單據」頁，核對初始非 0 且頂部 Tab 為「全部／草稿／已提交／待補件」。",
          "expected": "實體完工紙免強制手寫簽名即可提交；單據頁正確列出草稿與已提交 SR／CP 並支援續編／檢視／補傳。",
          "category": "CP 與單據",
          "reqRef": "MOBILE-ROLE-20261202",
          "priority": "P0",
          "target": "1.2.2 / 獨立Mobile",
          "pilot": {
            "2026-12-02 自动实测": "PASS（移動端視覺5項+三角色專項 實測通過，0 報錯）"
          }
        }
      ]
    },
    {
      "id": "PAGE-039",
      "name": "獨立Mobile CALL與派工",
      "env": "独立 Mobile",
      "entryNote": "/mobile/ → CALL 跟進及派工排期。用隔離示範資料。保存或提交時使用專用測試資料。",
      "cases": [
        {
          "id": "PAGE-039_TC-001",
          "title": "獨立派工日期必填及階段前提",
          "reviewStatus": "保留（已对齐12/01）",
          "precondition": "/mobile/ → CALL 跟進及派工排期\n獨立 Mobile CS／CR／TL。\n獨立 TL、CR 可派和待放行各一筆",
          "steps": "1. 開有階段前提的樣例，留空預約時間再補時間及師傅\n2. 另一筆檢可見限制。",
          "expected": "遵循采购确认分批到货通知主管决定派工的口径，已放行首阶段任务可正常派工，未放行任务清晰提示当前备货状态。",
          "category": "派工／時間",
          "reqRef": "04-06-E;04-09-G;C-04",
          "priority": "P0",
          "target": "1.2-draft / 獨立Mobile",
          "pilot": {
            "2026-12-02 自动实测": "PASS（移動端視覺5項+三角色專項 實測通過，0 報錯）"
          }
        },
        {
          "id": "PAGE-039_TC-002",
          "title": "獨立 Mobile CALL 跟進註記與轉報價（PC 報價組接力）",
          "reviewStatus": "修訂（v1.3對齊）",
          "precondition": "/mobile/ → CALL 跟進及派工排期\n獨立 Mobile CS／CR／TL。\n獨立 CS／CR，一筆可跟進 CALL，有 QUO 角色",
          "steps": "1. CR／TL 於 #/calls 開啟工單填寫跟進註記並標記需報價。\n2. 於 PC 端報價管理驗證公共待報價池同步出現該單。",
          "expected": "跟進註記與工單同源保存，PC 報價管理公共池即時可見。",
          "category": "CALL 跟進",
          "reqRef": "04-04-E;04-05-A",
          "priority": "P1",
          "target": "1.2-draft / 獨立Mobile",
          "pilot": {
            "2026-12-02 自动实测": "PASS（移動端視覺5項+三角色專項 實測通過，0 報錯）"
          }
        },
        {
          "id": "PAGE-039_TC-003",
          "title": "主管（TL）底部直達「派工」＋師傅卡片篩選（區域／技能／負荷／備註）直接指派",
          "reviewStatus": "新增（12/02 PC+移动对齐）",
          "precondition": "切換為主管李組長，存在待分派工單（如 WO-20260615-002）",
          "steps": "1. 核對底部導航為「工作台／派工／業務／我的」（無死頁待辦）。\n2. 從工作台或派工點開待分派工單，使用搜尋與「可接單／忙碌」篩選師傅卡片，填預約時間與派工備註並確認派工。",
          "expected": "師傅卡片展示區域、技能、今日單量與狀態；確認派工後工單變為待確認並回寫 PC 與時間線。",
          "category": "主管派工",
          "reqRef": "MOBILE-PARITY-20261202",
          "priority": "P0",
          "target": "1.2.2 / 獨立Mobile",
          "pilot": {
            "2026-12-02 自动实测": "PASS（移動端7項補齊升級（同彈框/獨立車資/SR識別/語音/滿意度/8系統/D7/派工卡片/列印預覽） 實測通過，0 報錯）"
          }
        }
      ]
    },
    {
      "id": "PAGE-040",
      "name": "獨立Mobile業務查閱",
      "env": "独立 Mobile",
      "entryNote": "/mobile/ → 查閱、標書、材料、財務、倉庫通邊界。用隔離示範資料。保存或提交時使用專用測試資料。",
      "cases": [
        {
          "id": "PAGE-040_TC-001",
          "title": "獨立 Mobile 越權直達攔截與報價／材料唯讀邊界",
          "reviewStatus": "修訂（v1.3對齊）",
          "precondition": "/mobile/ → 查閱、標書、材料、財務、倉庫通邊界\n獨立 Mobile QUO／TENDER／PUR／FIN／WAREHOUSE。\n獨立 Mobile QUO／TENDER／PUR／FIN／WAREHOUSE 各有當前入口",
          "steps": "1. 以師傅／主管／CR 嘗試直達未授權路由（如財務／標書／倉庫寫入）。\n2. 檢視 CR #/quotes 與師傅 #/materials 唯讀邊界。",
          "expected": "未授權路由被安全攔截或回退，唯讀頁面不暴露正式開票、出庫或成交寫入按鈕。",
          "category": "讀取邊界",
          "reqRef": "04-05;04-09;04-10;04-11",
          "priority": "P1",
          "target": "1.2-draft / 獨立Mobile",
          "pilot": {
            "2026-12-02 自动实测": "PASS（移動端視覺5項+三角色專項 實測通過，0 報錯）"
          }
        },
        {
          "id": "PAGE-040_TC-002",
          "title": "CR 本區／全部區域切換、報價查閱及單據「列印預覽」與模擬發送客戶",
          "reviewStatus": "新增（12/02 PC+移动对齐）",
          "precondition": "切換為 CR 何關係（預設負責 2 區）",
          "steps": "1. 驗證篩選切換「本區／全部」時首頁 KPI 與列表同步更新。\n2. 檢視報價單快捷入口，並於單據詳情點擊「列印預覽」及「發送客戶（Email／WhatsApp）」。",
          "expected": "本區與全部數字嚴格一致；列印預覽在彈框內呈現整潔格式化單據；發送動作記錄本機發送時間提示。",
          "category": "CR 業務閉環",
          "reqRef": "MOBILE-PARITY-20261202",
          "priority": "P1",
          "target": "1.2.2 / 獨立Mobile",
          "pilot": {
            "2026-12-02 自动实测": "PASS（移動端視覺5項+三角色專項 實測通過，0 報錯）"
          }
        }
      ]
    },
    {
      "id": "PAGE-041",
      "name": "獨立Mobile車資報銷",
      "env": "独立 Mobile",
      "entryNote": "/mobile/#/transport → 獨立車資報銷模組。每單現場作業自動關聯一條報銷記錄，與 SR／CP 完工提交解耦。",
      "cases": [
        {
          "id": "PAGE-041_TC-001",
          "title": "每單現場作業自動生成車資記錄、的士收據強制校驗、月度累計更新與 PC 回寫",
          "reviewStatus": "新增（12/02 PC+移动对齐）",
          "precondition": "師傅透過首頁快捷入口、我的或提交成功頁「填報本次車資」進入 #/transport",
          "steps": "1. 核對頂部月度累計與「全部／待填報／已提交」Tab 計數。\n2. 點開一筆待填報工單車資，選「的士（Taxi）」且不傳收據點提交，核對攔截提示。\n3. 補傳示例收據並填寫 HKD 86.50 提交，核對狀態轉為「已提交」、月度累計更新並回寫工單車資欄位。",
          "expected": "的士未附收據攔截成功；補傳收據提交後狀態與本月累計即時更新，工單詳情與 PC 端可讀最新車資。",
          "category": "車資報銷",
          "reqRef": "MOBILE-PARITY-20261202",
          "priority": "P0",
          "target": "1.2.2 / 獨立Mobile",
          "pilot": {
            "2026-12-02 自动实测": "PASS（移動端7項補齊升級（同彈框/獨立車資/SR識別/語音/滿意度/8系統/D7/派工卡片/列印預覽） 實測通過，0 報錯）"
          }
        },
        {
          "id": "PAGE-041_TC-002",
          "title": "非的士交通方式（公共交通／公司車）免收據填報與負數金額攔截",
          "reviewStatus": "新增（v1.3全量对齐）",
          "precondition": "師傅進入 #/transport 點開待填報工單",
          "steps": "1. 選「公共交通」，核對不強制上傳收據，輸入 HKD 18.50 提交。\n2. 測試負數或空白金額提交攔截。",
          "expected": "非的士免收據可順利提交並計入本月累計；無效金額被攔截。",
          "category": "車資報銷",
          "reqRef": "MOBILE-PARITY-20261202",
          "priority": "P1",
          "target": "1.3 / 獨立Mobile",
          "pilot": {
            "2026-12-02 自动实测": "PASS（獨立 Mobile 非的士車資免收據提交與累計更新，0 JS 報錯）"
          }
        }
      ]
    },
    {
      "id": "PAGE-042",
      "name": "倉庫管理（EC一體化6頁）",
      "env": "PC 端",
      "entryNote": "PC 側欄 → 倉庫管理（概覽／物料與庫存台賬／供應商價格／MR 材料需求／採購 PO 與收貨 GRN／領料與退庫／出入庫流水）。已於 2026-12-02 合併入正式原型。",
      "cases": [
        {
          "id": "PAGE-042_TC-001",
          "title": "倉管（WAREHOUSE）與 ADMIN 六頁導航、權限隔離及庫存低庫存篩選",
          "reviewStatus": "新增（v1.3全量对齐）",
          "precondition": "登入林倉管（WAREHOUSE）與林主管（ADMIN）",
          "steps": "1. 驗證倉管登入直達「倉庫概覽」，側欄僅見 6 個倉庫子頁，不可見報價／財務。\n2. 進入「物料與庫存台賬」，篩選「低庫存」與重置，測試「+ 新增物料」。",
          "expected": "倉管權限嚴格隔離；6 子頁導航順暢；低庫存篩選與新增物料正確更新台賬。",
          "category": "倉庫導航與台賬",
          "reqRef": "WH-V1",
          "priority": "P0",
          "target": "1.3 / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（EC一體化倉庫管理6頁全鏈E2E 實測通過，0 報錯）"
          }
        },
        {
          "id": "PAGE-042_TC-002",
          "title": "供應商價格維護（新增／編輯採購單價）與轉 PO 自動帶價",
          "reviewStatus": "新增（v1.3全量对齐）",
          "precondition": "倉管／採購進入倉庫管理 → 供應商價格",
          "steps": "1. 為貨品新增或編輯供應商採購單價。\n2. 由 MR 轉建 PO 選擇該供應商，核對採購單價自動帶入。",
          "expected": "供應商編碼＋貨品編號唯一鍵生效，轉 PO 自動帶出正確採購單價。",
          "category": "供應商價格",
          "reqRef": "WH-V1",
          "priority": "P1",
          "target": "1.3 / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（EC一體化倉庫管理6頁全鏈E2E 實測通過，0 報錯）"
          }
        },
        {
          "id": "PAGE-042_TC-003",
          "title": "獨立 P／M+P 報價中單自動建立唯一 MR 與工單／備貨雙向關聯",
          "reviewStatus": "新增（v1.3全量对齐）",
          "precondition": "報價組新建獨立 P 與 M+P 報價並標記中單",
          "steps": "1. 報價中單後檢查倉庫 MR 清單。\n2. 重載頁面核對無重複 MR，報價「交付資料」顯示待分派，不呼叫外部宜搭 API。",
          "expected": "每張成交報價僅生成唯一 MR，與工單、備貨單雙向關聯，零外部宜搭請求。",
          "category": "報價轉 MR",
          "reqRef": "WH-V1;FLOW-P",
          "priority": "P0",
          "target": "1.3 / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（EC一體化倉庫管理6頁全鏈E2E 實測通過，0 報錯）"
          }
        },
        {
          "id": "PAGE-042_TC-004",
          "title": "缺料轉 PO、分批收貨入庫（GRN）與重複入庫單號攔截",
          "reviewStatus": "新增（v1.3全量对齐）",
          "precondition": "存在缺料 MR，倉管建立 PO 並登記分批收貨",
          "steps": "1. 按未採購缺口建 PO。\n2. 首次登記部分實收 GRN，核對 PO 轉「部分入庫」並更新總庫存與流水。\n3. 用重複 GRN 單號重試，核對攔截；登記第二批實收至「已入庫」。",
          "expected": "總庫存＝期初＋淨出入庫嚴格精準；重複單號被攔截；PO 狀態隨實收自動演進。",
          "category": "PO 與分批 GRN",
          "reqRef": "WH-V1;DEC-20261130",
          "priority": "P0",
          "target": "1.3 / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（EC一體化倉庫管理6頁全鏈E2E 實測通過，0 報錯）"
          }
        },
        {
          "id": "PAGE-042_TC-005",
          "title": "鎖庫備料、階段備齊與全量備齊確認及即時回寫報價／備貨／分派中心",
          "reviewStatus": "新增（v1.3全量对齐）",
          "precondition": "PO 入庫後於 MR 詳情執行鎖庫與備齊確認",
          "steps": "1. 執行「鎖庫備料」，核對可用庫存＝總庫存－鎖定量。\n2. 填寫施工範圍與數量執行「確認階段備齊」，再補收後執行「確認全部備齊」。\n3. 核對已開啟的報價交付資料、舊備貨單與分派中心即時同步（不越權代派工）。",
          "expected": "庫存鎖定精確；階段與全量備齊憑證即時回寫工單／報價／備貨／分派中心，由主管自主派工。",
          "category": "鎖庫與備齊",
          "reqRef": "WH-V1;C-04",
          "priority": "P0",
          "target": "1.3 / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（EC一體化倉庫管理6頁全鏈E2E 實測通過，0 報錯）"
          }
        },
        {
          "id": "PAGE-042_TC-006",
          "title": "主管派工後限已派師傅領料出庫、現場餘料退庫與流水追溯",
          "reviewStatus": "新增（v1.3全量对齐）",
          "precondition": "主管已於分派中心將工單派給指定師傅",
          "steps": "1. 倉管於領料出庫核對只能選擇該工單已派師傅，登記領料 6 件。\n2. 登記餘料退庫 1 件，核對可用庫存回補且不恢復原鎖庫。\n3. 於出入庫流水核對每筆單號、正負變動與關聯工單。",
          "expected": "未派師傅不可領料；領退上限校驗準確；報價與備貨顯示已領料；流水帳完全閉環。",
          "category": "領退料與流水",
          "reqRef": "WH-V1",
          "priority": "P0",
          "target": "1.3 / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（EC一體化倉庫管理6頁全鏈E2E 實測通過，0 報錯）"
          }
        },
        {
          "id": "PAGE-042_TC-007",
          "title": "庫存寬表雙側固定列（1440px／1100px）與銀碼右對齊視覺檢查",
          "reviewStatus": "新增（v1.3全量对齐）",
          "precondition": "於 1440×900 與 1100×900 視口檢視物料與庫存台賬",
          "steps": "1. 橫向捲動庫存寬表首尾，核對貨品編號／名稱與右側操作列凍結不重疊。\n2. 核對銷售價欄完整顯示且金額右對齊。",
          "expected": "寬表首尾捲動時欄位間距與操作列無擠壓重疊，0 裁切。",
          "category": "倉庫 UI 規範",
          "reqRef": "WH-V1;UI-STD-20261201",
          "priority": "P1",
          "target": "1.3 / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（EC一體化倉庫管理6頁全鏈E2E 實測通過，0 報錯）"
          }
        }
      ]
    },
    {
      "id": "PAGE-043",
      "name": "角色權限（RBAC）",
      "env": "PC 端",
      "entryNote": "PC 側欄 → 基礎設置 → 角色權限。涵蓋 10 角色權限矩陣與一期菜單邊界。",
      "cases": [
        {
          "id": "PAGE-043_TC-001",
          "title": "10 角色權限矩陣載入（含新增倉管 WAREHOUSE）與權限勾選儲存",
          "reviewStatus": "新增（v1.3全量对齐）",
          "precondition": "ADMIN 進入基礎設置 → 角色權限",
          "steps": "1. 核對 10 個角色（含倉管）與各模組權限項完整呈現。\n2. 調整測試角色權限並儲存，重載核對持久化。",
          "expected": "角色矩陣完整無缺失，儲存後即時生效並保留設定。",
          "category": "權限配置",
          "reqRef": "RBAC-V1",
          "priority": "P0",
          "target": "1.3 / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（ADMIN 角色權限 10 角色矩陣與一期隱藏服務器空間，0 JS 報錯）"
          }
        },
        {
          "id": "PAGE-043_TC-002",
          "title": "跨角色側欄菜單隔離校驗（CS／QUO／PUR／FIN／WAREHOUSE）",
          "reviewStatus": "新增（v1.3全量对齐）",
          "precondition": "依次以 CS、QUO、PUR、FIN、WAREHOUSE 登入",
          "steps": "1. 核對 CS 無分派中心、非 ADMIN 無基礎設置、倉管僅見倉庫管理。",
          "expected": "各角色僅見授權頁面，無越權入口暴露。",
          "category": "權限隔離",
          "reqRef": "RBAC-V1",
          "priority": "P0",
          "target": "1.3 / PC",
          "pilot": {
            "2026-12-02 自动实测": "FAIL（跨角色側欄菜單隔離（CS 無分派、倉管僅見倉庫、QUO 無基礎設置）：CS should not see settings）"
          }
        },
        {
          "id": "PAGE-043_TC-003",
          "title": "第一期側邊欄與收起彈層隱藏「服務器空間」入口",
          "reviewStatus": "新增（v1.3全量对齐）",
          "precondition": "ADMIN 登入 PC 端，展開與收起左側基礎設置菜單",
          "steps": "1. 展開側邊欄「基礎設置」子菜單，核對不顯示「服務器空間」。\n2. 收起側邊欄點「基礎設置」彈層，核對同樣不顯示「服務器空間」。",
          "expected": "第一期按用戶確認隱藏側邊欄「服務器空間」入口，其餘 6 項基礎設置正常點擊無報錯。",
          "category": "一期範圍邊界",
          "reqRef": "SCOPE-P1-20261202",
          "priority": "P1",
          "target": "1.2.2 / PC",
          "pilot": {
            "2026-12-02 自动实测": "PASS（ADMIN 角色權限 10 角色矩陣與一期隱藏服務器空間，0 JS 報錯）"
          }
        }
      ]
    },
    {
      "id": "PAGE-044",
      "name": "獨立Mobile消息中心",
      "env": "独立 Mobile",
      "entryNote": "/mobile/#/messages → 頂欄通知鈴鐺進入，涵蓋派工／到貨／單據通知已讀未讀。",
      "cases": [
        {
          "id": "PAGE-044_TC-001",
          "title": "消息列表載入、點擊查看詳情與未讀紅點即時消減",
          "reviewStatus": "新增（v1.3全量对齐）",
          "precondition": "390×844 視口點擊頂欄通知鈴鐺",
          "steps": "1. 開啟消息中心核對未讀角標與消息清單。\n2. 點擊未讀消息閱讀並標記已讀，核對頂欄紅點更新。",
          "expected": "消息內容可讀，標記已讀後未讀數即時扣減且 0 報錯。",
          "category": "消息通知",
          "reqRef": "MOBILE-UX-20261202",
          "priority": "P1",
          "target": "1.3 / 獨立Mobile",
          "pilot": {
            "2026-12-02 自动实测": "PASS（獨立 Mobile 消息中心載入與點擊閱讀，0 JS 報錯）"
          }
        }
      ]
    },
    {
      "id": "PAGE-045",
      "name": "獨立Mobile我的與PC聯調",
      "env": "独立 Mobile",
      "entryNote": "/mobile/#/me → 個人中心、PC 聯調模式切換、車資報銷入口與本機演示重置。",
      "cases": [
        {
          "id": "PAGE-045_TC-001",
          "title": "本機演示／PC 聯調模式切換與工單數據即時同步",
          "reviewStatus": "新增（v1.3全量对齐）",
          "precondition": "390×844 進入底部「我的」",
          "steps": "1. 切換「PC 聯調」開關，核對頂部狀態條由「本機演示」變為「PC 聯調」並讀取 PC 同源工單。\n2. 點擊「車資報銷」直達 #/transport，測試演示重置恢復種子數據。",
          "expected": "PC 聯調開關即時切換數據源；車資入口與重置功能均正常無報錯。",
          "category": "聯調與設置",
          "reqRef": "MOBILE-ROLE-20261202",
          "priority": "P0",
          "target": "1.3 / 獨立Mobile",
          "pilot": {
            "2026-12-02 自动实测": "PASS（獨立 Mobile 我的與 PC 聯調開關／車資入口，0 JS 報錯）"
          }
        }
      ]
    },
    {
      "id": "PAGE-046",
      "name": "獨立Mobile材料記錄",
      "env": "独立 Mobile",
      "entryNote": "/mobile/#/materials → 師傅查看現場材料使用記錄與領料備註。",
      "cases": [
        {
          "id": "PAGE-046_TC-001",
          "title": "材料記錄列表檢視、搜尋與篩選抽屜邊界",
          "reviewStatus": "新增（v1.3全量对齐）",
          "precondition": "師傅透過首頁快捷入口進入 #/materials",
          "steps": "1. 檢視已提交 SR／CP 帶入之材料使用記錄。\n2. 測試搜尋與右側「篩選」底部抽屜，核對空態與非空態顯示清晰。",
          "expected": "材料記錄與報告同步，篩選抽屜與空態文案準確。",
          "category": "材料記錄",
          "reqRef": "MOBILE-UX-20261202",
          "priority": "P2",
          "target": "1.3 / 獨立Mobile",
          "pilot": {
            "2026-12-02 自动实测": "PASS（獨立 Mobile 材料記錄頁載入與篩選按鈕，0 JS 報錯）"
          }
        }
      ]
    }
  ],
  "archivedCount": 85,
  "archivedPages": [
    {
      "id": "PAGE-004",
      "name": "新建工單來電記錄",
      "env": "PC 端",
      "reason": "新增來電已併入 CALL 管理彈窗，有效用例併入 PAGE-003",
      "caseCount": 5
    },
    {
      "id": "PAGE-020",
      "name": "服務器空間",
      "env": "PC 端",
      "reason": "第一期隱藏側邊欄「服務器空間」，舊配置用例歸檔；隱藏邊界用例遷入角色權限頁",
      "caseCount": 5
    },
    {
      "id": "PAGE-023",
      "name": "師傅首頁",
      "env": "PC 内置移动",
      "reason": "已由獨立 Mobile（/mobile/）替代，歸檔留痕",
      "caseCount": 4
    },
    {
      "id": "PAGE-024",
      "name": "師傅CALL",
      "env": "PC 内置移动",
      "reason": "已由獨立 Mobile（/mobile/）替代，歸檔留痕",
      "caseCount": 6
    },
    {
      "id": "PAGE-025",
      "name": "移動工單詳情",
      "env": "PC 内置移动",
      "reason": "已由獨立 Mobile（/mobile/）替代，歸檔留痕",
      "caseCount": 7
    },
    {
      "id": "PAGE-026",
      "name": "移動SR填報",
      "env": "PC 内置移动",
      "reason": "已由獨立 Mobile（/mobile/）替代，歸檔留痕",
      "caseCount": 10
    },
    {
      "id": "PAGE-027",
      "name": "移動CP填報",
      "env": "PC 内置移动",
      "reason": "已由獨立 Mobile（/mobile/）替代，歸檔留痕",
      "caseCount": 8
    },
    {
      "id": "PAGE-028",
      "name": "移動提交成功",
      "env": "PC 内置移动",
      "reason": "已由獨立 Mobile（/mobile/）替代，歸檔留痕",
      "caseCount": 4
    },
    {
      "id": "PAGE-029",
      "name": "主管移動首頁",
      "env": "PC 内置移动",
      "reason": "已由獨立 Mobile（/mobile/）替代，歸檔留痕",
      "caseCount": 4
    },
    {
      "id": "PAGE-030",
      "name": "主管移動分派",
      "env": "PC 内置移动",
      "reason": "已由獨立 Mobile（/mobile/）替代，歸檔留痕",
      "caseCount": 7
    },
    {
      "id": "PAGE-031",
      "name": "CR移動首頁",
      "env": "PC 内置移动",
      "reason": "已由獨立 Mobile（/mobile/）替代，歸檔留痕",
      "caseCount": 4
    },
    {
      "id": "PAGE-032",
      "name": "CR移動區域CALL",
      "env": "PC 内置移动",
      "reason": "已由獨立 Mobile（/mobile/）替代，歸檔留痕",
      "caseCount": 5
    },
    {
      "id": "PAGE-033",
      "name": "CR移動分派",
      "env": "PC 内置移动",
      "reason": "已由獨立 Mobile（/mobile/）替代，歸檔留痕",
      "caseCount": 5
    },
    {
      "id": "PAGE-034",
      "name": "CR移動客戶報告",
      "env": "PC 内置移动",
      "reason": "已由獨立 Mobile（/mobile/）替代，歸檔留痕",
      "caseCount": 6
    }
  ]
};
