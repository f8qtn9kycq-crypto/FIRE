# FIRE 遷移稽核與切換紀錄

## 來源與範圍

依使用者 2026-12-12 的 FIRE 遷移要求與 #69。已讀取 ChatGPT「Evaluate Vercel Migration」的實際交接文字；只套用稽核、相容、保留資料、分階段驗證原則，不套用 Rehab-Workout 的醫療／動作資料模型。

main／目前 Pages 部署基準為 `31a9cede97600d12e9eddcb4328f241903a5ceb3`。既有 #66 提供無數字網址，#67 提供本機 JSON 搬移；本 PR 接在 #67 `cd0ad4b98bd670a8d106db9bdfea7212fad1ac77` 後，唯一部署設定與 CI 單位為 #68。#68 原 head `f0d5c03766ae3744eb624a096be1d2234dba9040` 的重複網址／分享實作已被 #66／#67 取代，Git 歷史保留原提交，沒有 force push。

## 原始碼與資料盤點

- `src/App.jsx` 使用 `fire-inputs`；`src/hooks/useLocalStorage.js` 與 `src/utils/storagePersistence.js` 是讀寫入口。`src/` 靜態搜尋未發現其他應用程式儲存鍵、sessionStorage、IndexedDB 或 service worker。這不是使用者裝置全部資料的盤點。
- `fire-inputs` 是目前方案，已知欄位共 15 個：age、lifeExp、cash、investments、income、expenses、annualContrib、retAge、retPre、retPost、swr、inf、incTax、currencyCode、cgTax。金額保留原幣別與萬位慣例；TWD／USD 沿用既有換算。income／incTax 是保留欄位，本次不重新定義其意義或推算歷史資料。
- 沿用 `normalizeInputs`。#67 只匯出已知正規化欄位，不把未知屬性、姓名、來源 URL 或其他瀏覽器儲存內容複製到新來源。原來源資料不會因匯出而改變。
- 檔案格式維持版本 1、UTF-8 64 KiB 上限。只讀使用者手選本機檔，驗證／預覽後確認才寫入；儲存成功才更新記憶體。取消、非法檔及讀寫失敗保留原紀錄，沒有伺服器／雲端儲存或自動跨站同步。
- fireEngine、formatters、monteCarlo、monteCarloModel、scenarios、taxAssumptions、retirementReadiness、validateRetirementAssumptions、retirementAssetBreakdown、earliestRetirementAge 共 10 個核心檔案的 Git blob，#67 與 main 相同。本 PR 的整個 `src/`、`tests/`、`index.html` 亦與 #67 相同。
- 主要流程仍是輸入、結果、預測、風險、稅務、FAQ、公式；畫面切換使用 React state，沒有新增 pathname router 或後端。外部資料來源連結仍由使用者點按，應用程式碼未新增請求 API。

## 路由與 CI/CD

- 保留 `vite.config.js` 預設 `/FIRE/`，供 Pages 相容站建置。
- `vercel.json` 使用既有根路徑 Vite 建置與 dist，新增測試前置：`npm run test:app && npm run build -- --base=/`。`npm ci` 與 Node 24.x 對齊既有 Vercel 專案。
- `/FIRE/` 精確 rewrite 到 `/index.html`，`/FIRE/:path*` rewrite 到同來源 `/:path*`；沒有跨來源 redirect，也不建立帶原 query 的遷移連結。
- GitHub 的 Build workflow 保留 `build` job 名稱與既有 Project gate，順序為鎖定安裝、全套測試、根路徑建置、Pages 建置。只有 push main 才上傳 Pages 產物並部署至原 `github-pages` 環境。
- 原獨立 deploy.yml 的 Pages job 合併至 Build workflow，依賴 build 成功且只授予 Pages／OIDC 寫入權限。這是消除重複建置，不是停用 Pages。
- Vercel 沿用 Git 綁定與既有保護，部署內先跑所有應用測試。完整 `npm test` 的 84 項仍由 GitHub CI 執行；Vercel 的 `test:app` 自動發現所有測試檔，只排除需 jq 的 workflow-gates.test.mjs，保留全部財務／個資／狀態測試。PR CI、Vercel 建置與必要獨立審查仍分開記錄；Vercel READY 不代表 production 或合併門檻通過。

## 已完成證據

只用合成資料，未開啟真實使用者瀏覽器紀錄。

- 本機 Node v24.15.0，`npm ci`、`npm test` 84/84、根路徑建置、Pages 建置及 `git diff --check` 通過。
- 兩份 HTML 分別確認 `/assets/` 與 `/FIRE/assets/`，沒有互相混用。
- 本機 YAML／JSON 解析及 9 項部署政策檢查通過，包括 main-only、PR 不部署、job 依賴、測試先行、artifact 順序、最小權限及同來源 rewrite。實際 GitHub CI／Vercel 路由仍須以本 PR exact head 驗證。
- GitHub API：Pages 為 workflow 模式、HTTPS，既有環境網址 `https://f8qtn9kycq-crypto.github.io/FIRE/`，部署 `7441326960` success，SHA 與上述 main 相同。
- 先前 #67 的兩個 HTTPS Preview 來源已完成 35 項 DATA 及 26 項 URL 自動化，#66 Preview 另有 26 項 URL 自動化。這些只屬於先前 head，本 PR 的整合 Preview 與 `/FIRE/` 路由結果於 PR 留言補上。
- 使用者自述 iPhone 13／Codex 內建瀏覽器 Pass，但沒有提供完整操作範圍；不擴張為所有手機案例或正式環境驗收通過。

## 擴展、搬移、驗證、收縮

1. 必要審查與明確合併核准後，依序納入 #66、#67、#68；先讓 Pages 具備隱私修正與匯出功能。每次 base／head 改變都重查 CI、差異與必要審查，不直接沿用舊 SHA 結果。
2. Vercel production 發布使用經核准、測試通過的整合版本；確認實際 deployment SHA、環境與正式入口，保持既有權限，不以 Preview URL 假裝正式站。
3. 使用合成資料從實際具匯出功能的 Pages 來源下載，在 Vercel 正式來源手動選檔，核對全部欄位、幣別、結果及刷新；對已有不同方案的來源重測取消／壞檔／版本／大小／存檔失敗。原站原始資料保持。
4. 驗證所有既有流程、根與相容路徑、320／375／390px、鍵盤與實際手機，保存真人觀察與自動化的分別證據。
5. production parity、實際 Pages→production 搬移、真人／真機、回復方法及明確退役授權未齊之前，持續保留 Pages，不加自動轉址、不清原站 LocalStorage。

## 回復路徑與未完成門檻

Pages 保留為回復入口。首次正式部署驗證失敗時先保留舊入口及原來源資料；不要為了切換清除瀏覽器資料。若新來源已有方案，搬移前可用既有手動匯出留存；不新增自動覆寫或反向同步。部署回退與資料還原是不同操作，資料還原始終由使用者選檔並確認。

目前 production、實際 Pages→production、完整真人／真機與必要 Claude 審查 Pending；PR 合併仍需明確授權。本 PR 只完成可逆準備、相容設定與驗證，不自行退役 Pages。

## 委派紀錄

指定 `gpt-6-luna`／medium，可驗證實際模型 NOT VERIFIED；repo 為 Tier 3，子任務是低風險唯讀機械盤點，範圍僅儲存 API／欄位、核心 blob 與 UI 靜態來源。父代理確認 src／tests／index 相對 #67 無差異、10 核心與 main 相同、讀取原需求及 GitHub 實際部署，完成 84 項測試與兩種建置。子代理無返工；其 schema 單位未明部分由父代理保留為不確定性，不增加金融假設。品質提升、節費與最優選模 NOT VERIFIED。

初次整合 head f375c00 的 Vercel 建置實際失敗：映像缺少 jq，兩項 workflow fixture 測試無法執行。修正為上述應用測試入口，沒有略過 GitHub 的完整 workflow gate，也未新增系統依賴。新 head 的 CI／部署結果於 PR 留言重查。

相容路由實測：a731c26 的 `/`、`/FIRE`、`/FIRE/index.html` 皆 200，但 `/FIRE/` 為 404；根路徑 26 項 URL 斷言已通過。修正加入優先的精確 `/FIRE/`→`/index.html` 同來源 rewrite；新 head 必須重測，不沿用舊路徑結論。
