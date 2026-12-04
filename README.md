# 國立臺灣科技大學 第一學生餐廳人流動線模擬與最佳化
## NTUST Student Cafeteria No. 1 — Pedestrian Flow Simulation & Optimization
### 工作研究 (Work Study) 課程期末專題報告系統

> ⚠️ **學術研究聲明 (Academic Research Notice)**  
> **Simulation Results Based on Estimated Parameters — Pending Field Observation**  
> （本專題現有模型之空間尺寸、到達率、步行速度與作業時間皆為工程估計值與文獻基準值。改善方案將在期末實地碼表記錄與動線錄影校正後建立，本系統嚴格不採用虛構之改善成果。）

---

## 一、專題概述 (Project Overview)

國立臺灣科技大學第一學生餐廳為校內師生重要之午餐核心聚點。每逢中午 12:10 下課尖峰時段，由左右兩側戶外階梯湧入之用餐人潮，與用餐完畢欲前往回收餐盤、倒廚餘、洗手及離場之學生動線，在中央狹窄走道（淨寬僅約 1.80 公尺）產生高度交會與衝突。

其中，**7 號廚餘傾倒桶**與**南側洗手台**因平均作業時間較長，極易產生排隊回堵（Queue Spillback），進而阻斷南北向主幹動線。

本專案運用**工作研究（Work Study）**之方法工程（Methods Engineering）、時間研究（Time Study）與動作研究（Motion Study）精神，結合微觀行人動力學（Microscopic Pedestrian Dynamics），建立了一套完整的 3D 動態人流模擬、量化統計、瓶頸分析與改善評估系統。

---

## 二、環境安裝與啟動方式 (Installation & Quick Start)

本系統採用輕量化 Python Flask 提供 HTTP 靜態與動態服務，前端採用原生 Three.js 與 Chart.js，支援 100% 本機離線運行。

### 1. 系統需求
* Python 3.8+ (已於 Python 3.12 測試通過)
* 現代網頁瀏覽器（Google Chrome 或 Microsoft Edge，支援 WebGL 硬體加速）

### 2. 安裝必要套件
請於專案根目錄開啟終端機，執行：
```bash
pip install -r requirements.txt
```
*`requirements.txt` 內容包含：*
* `flask>=2.3.0`
* `werkzeug>=2.3.0`

### 3. 一鍵啟動本機伺服器
於專案根目錄執行：
```bash
python app.py
```
啟動後伺服器將於本機提供服務：
* **首頁網址**：`http://localhost:5000/` 或 `http://127.0.0.1:5000/`
* 亦可於 Windows 直接雙擊執行 `start_server.bat`。

---

## 三、網站五大主功能導覽 (5 Main Navigation Pages)

系統頂部導覽列提供 5 個主要功能頁面，**切換頁面時絕不中斷或重置正在執行的背景人流模擬**：

### 1. 📖 研究總覽 (Overview)
* 專題名稱與臺灣科大（NTUST）工管系工作研究期末專題背景。
* 詳細研究動機、研究目的、研究空間邊界（走道寬度、11 處回收籃、洗手台、雙向通行階梯）。
* 系統微觀動力學力學模型與工作研究方法論介紹。

### 2. 🎮 即時模擬 (Simulation)
* **3D 微觀即時模擬畫面**：半寫實大學生人物模型、真實碰撞避讓、雙向互讓、排隊與回堵消解。
* **三種預設情境 (Scenarios)**：
  * **情境 A — 離峰時段 (Off-Peak)**：進出人數較少，無排隊回堵。
  * **情境 B — 一般午餐時段 (Regular Lunch)**：人流適中，局部短暫排隊。
  * **情境 C — 12:10 尖峰時段 (Peak 12:10)**：下課人潮湧入，廚餘桶與洗手台顯著回堵。
* **播放與視角控制**：Start、Pause、Resume、Reset、停止生成（Stop Spawning）、0.5x～10x 播放倍速、6 種相機視角（Overview、Top-Down、Left Stair、Right Stair、Recycling Area、Sink）。
* **即時遙測看板**：在場人數、進入/離場人次、排隊中人數、阻擋中人數、平均等待秒數、7 號桶與洗手台排隊長度、交會衝突次數。

### 3. 📊 量化分析儀表板 (Analytics Dashboard)
* **Tab 1: KPI Overview**：2.1 人流量分析、2.2 時間互斥拆解分析、2.3 動線與衝突分析。
* **Tab 2: Real-time Charts (A-E)**：Chart.js 即時圖表（時序人數折線圖、時間組成圓餅圖、設施等待長條圖、排隊時序圖、動態瓶頸排行榜）。
* **Tab 3: Facility Utilization**：11 處回收籃與洗手台之累計使用人數、忙碌時間與利用率（%）。
* **Tab 4: CSV & Report Export**：完整數據匯出與高解析度截圖。
* **Tab 5: Run History**：歷史模擬紀錄管理與儲存。
* **Tab 6: Before vs. After**：改善前後指標架構預覽。

### 4. ⚖️ 方案比較與批次模擬 (Comparison)
* **Dual-Run KPI Comparison**：由歷史紀錄選擇任兩次模擬（如基準組 vs 實驗組），進行 11 項關鍵指標之絕對差值與改善率（%）量化比對，並具備條件不一致警示。
* **Batch Simulation (批次模擬)**：支援 1 Run、5 Runs、10 Runs 或自訂次數批次模擬。採用配對隨機種子（Paired Seeds），關閉渲染極速計算，自動統計平均值（Mean μ）、標準差（Std Dev σ）、極值（Min/Max）與樣本數（N）。
* **Layout Scheme Manager (方案配置管理)**：保留 Before Layout 為唯讀基準，支援複製並建立 After Layout A/B/C，獨立調整設施座標與樓梯角度。

### 5. ⚙️ 參數設定與實地觀測追蹤 (Settings)
* **實地觀測資料來源追蹤表 (Provenance Registry)**：所有參數清楚標記 `Estimated` (假設值)、`Observed` (實地觀察值)、`Calculated` (計算值) 或 `Experimental` (測試值)，附帶觀測日期、樣本數與備忘筆記。
* 支援實地觀測中繼資料之 JSON 匯入與匯出。

---

## 四、簡報展示模式 (Presentation Mode)

專為教室單槍投影機與學術報告設計的一鍵展示模式：
* 點擊頂部 **「📽️ Presentation」** 按鈕或使用快速鍵進入。
* 自動切換至**全螢幕**，隱藏不必要的側邊欄與細部設定，將 3D 畫面極大化。
* 頂部與底部懸浮高對比大字體 HUD，教室後排亦能清楚閱讀。
* 提供 4 種簡報展示視角：
  * **Mode A — Live Simulation**：即時人流與壅塞動態。
  * **Mode B — Bottleneck Analysis**：自動開啟 3D 等待時間熱力圖與瓶頸指標。
  * **Mode C — Flow Trajectories**：展示 5 條微觀動線軌跡。
  * **Mode D — Before vs. After**：展示基準數據與改善目標，明確提示待實地數據觀測後建立方案。
* 支援點擊「📸 PNG Export」一鍵匯出高解析度帶浮水印簡報圖檔；按 `Esc` 鍵一鍵退出。

---

## 五、工作研究量化指標與統計公式 (Work Study Formulas)

### 1. 離場輸送量 (Throughput)
$$\text{Throughput} = \frac{\text{Total Departures}}{\frac{\text{Simulation Time (seconds)}}{60}} \quad (\text{persons/minute})$$

### 2. 嚴格互斥且非重疊之時間拆解 (Mutually Exclusive Time Decomposition)
針對完成離場之每位學生 $i$，其系統總停留時間 strictly satisfies：
$$\text{Total Time}_i = \text{Walking Time}_i + \text{Service Time}_i + \text{Queueing Time}_i + \text{Blocking Time}_i + \text{Other Time}_i$$
* **Walking Time**：學生以速度 $>0.05\text{ m/s}$ 朝向目標節點移動的時間。
* **Service Time**：於 11 處回收籃或洗手台作業區實際傾倒/洗手的時間。
* **Queueing Time**：因前方有人作業而在設施排隊隊列中等待的時間。
* **Blocking Time**：因走道人潮推擠、對向會車互讓（Yielding）而減速停頓的時間。
* **Other Time**：微小轉向或離場緩衝時間。

### 3. 設施營運利用率 (Facility Utilization Rate)
$$\text{Utilization Rate}_j = \min\left(100\%, \frac{\text{Total Busy Time}_j}{\text{Capacity}_j \times \text{Simulation Time}} \times 100\%\right)$$
* 本系統回收籃與洗手台皆為單一伺服台（$\text{Capacity} = 1$）。

### 4. 改善率計算公式 (Improvement Percentage)
* **越小越好指標**（時間、等待、排隊、受阻、行走距離、佇列長度、衝突次數）：
  $$\text{Improvement Rate} = \frac{\text{Before Value} - \text{After Value}}{\text{Before Value}} \times 100\%$$
* **越大越好指標**（離場輸送量 Throughput、動線完成率）：
  $$\text{Improvement Rate} = \frac{\text{After Value} - \text{Before Value}}{\text{Before Value}} \times 100\%$$
* 當 $\text{Before Value} = 0$ 時，系統安全回傳 `N/A`，絕不產生除以零錯誤。

### 5. 批次模擬統計指標 (Batch Simulation Statistics)
針對 $N$ 次配對隨機種子模擬之各項指標 $X = \{x_1, x_2, \dots, x_N\}$：
* **平均值 (Mean)**：
  $$\mu = \frac{1}{N}\sum_{i=1}^N x_i$$
* **樣本標準差 (Sample Standard Deviation)**：
  $$\sigma = \sqrt{\frac{1}{N-1}\sum_{i=1}^N (x_i - \mu)^2} \quad (N > 1)$$

---

## 六、研究資料匯出格式清單 (Export Data Formats)

所有匯出之 CSV 檔案皆內建 **UTF-8 BOM (`\ufeff`)**，相容微軟 Excel，開啟時絕無中文亂碼：

1. **`student_records.csv`**：每位學生的進出地點、時間點、非重疊時間拆解（行走、作業、排隊、受阻）、實際軌跡累積行走距離與衝突次數。
2. **`facility_records.csv`**：11 個回收桶、洗手台及左右樓梯的使用人次、作業時間、排隊時間、最大排隊與利用率。
3. **`time_series.csv`**：每秒固定間隔記錄之進入、離場、在場、行走中、排隊中與受阻人數時序數據。
4. **`heatmap_data.csv`**：$0.25\text{ m}$ 空間網格（$36 \times 18 = 648$ 個單元）之座標、人流密度、通行次數、等待時間與衝突次數。
5. **`summary.csv`**：全系統關鍵 KPI 指標摘要、情境設定與隨機種子。
6. **`simulation_config.json`**：完整參數與空間幾何設定檔，保證學術重現性。
7. **`comparison_results.csv`**：改善前後比對報表（差值、改善率與評估）。
8. **`batch_simulation_results.csv`**：批次模擬統計指標彙整與各次原始數值。
9. **`3D Scene Screenshot PNG`**：包含學術標題、情境與隨機種子浮水印之高解析度畫面截圖。
10. **`Heatmap Texture PNG`**：空間網格熱力圖獨立圖檔。

---

## 七、第三方套件與模型授權聲明 (Licenses)

本專題為國立臺灣科技大學工業管理系「工作研究 (Work Study)」課程專題，所有採用之套件與素材均遵循開源授權協議：
* **Three.js** (v0.160.0)：MIT License. (Copyright © 2010-2024 Three.js Authors)
* **Chart.js** (v4.4.1)：MIT License. (Copyright © 2014-2024 Chart.js Contributors)
* **Flask & Werkzeug**：BSD-3-Clause License. (Copyright © Pallets Projects)
* **3D 人物模型與骨架動畫**：採用開放式 CC0 / Royalty-Free 創用授權模型資源，經微縮化與材質調整後用於校園學術非營利研究。

---

*國立臺灣科技大學 工業管理系 工作研究課程期末專題小組 敬製 (2026)*
