# Today’s Weather

## 本機安裝與啟動

1. 安裝 Node.js 24 和 npm，在專案根目錄執行 `npm ci`。
2. 若尚無 `.env.local`，將 [.env.example](.env.example) 複製為 `.env.local`。在檔案中填入有效的 OpenWeather 金鑰。

   ```dotenv
   OPENWEATHER_API_KEY=你的金鑰
   ```

3. 執行 `npm run dev`，開啟終端機顯示的網址。

## 正式部署

在 Vercel 使用 Vite 建置，於 Production 設定 `OPENWEATHER_API_KEY`，由 [api/weather.ts](api/weather.ts) 處理同源搜尋。正式網域需與 [productionOrigin](server/weatherAccess.ts) 一致。請從網站的搜尋框測試，直接在網址列開啟 API 會被拒絕。

### 自行架設主機

1. 安裝依賴後執行 `npm run build`，將 `dist/` 的內容部署到網站根目錄。
2. 在同一台主機的公開目錄外放置 `server/`、`shared/` 和 `package.json`。設定伺服器環境變數 `OPENWEATHER_API_KEY`，在這三者的共同目錄用 Node.js 24 啟動並持續執行天氣服務。

   ```sh
   node --input-type=module -e "import { createServer } from 'node:http'; import { weatherApi } from './server/weatherApi.ts'; createServer(weatherApi(process.env.OPENWEATHER_API_KEY)).listen(3000, '127.0.0.1')"
   ```

3. 啟用 HTTPS，將同源的 `GET /api/weather` 反向代理到 `http://127.0.0.1:3000/api/weather`，保留公開的 Host、瀏覽器來源標頭及查詢參數。請先確認 `productionOrigin` 與公開來源一致。自架模式依直接連線位址計數，使用同一台代理的訪客可能共用額度。

## 城市資料

城市建議由 [GeoNames cities15000](https://download.geonames.org/export/dump/) 整理而成，依人口排序，合併同國同名地點並擷取部分別名。資料採 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 授權。[轉換工具](scripts/build-cities.mjs) 可從解壓縮後的文字檔重建清單。
