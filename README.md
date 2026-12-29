# Today’s Weather

## 本機安裝與啟動

1. 安裝 Node.js 24 和 npm，在專案根目錄執行 `npm ci`。
2. 若尚無 `.env.local`，將 [.env.example](.env.example) 複製為 `.env.local`。在檔案中填入有效的 OpenWeather 金鑰。

   ```dotenv
   OPENWEATHER_API_KEY=你的金鑰
   ```

3. 執行 `npm run dev`，開啟終端機顯示的網址。

## 正式部署

1. 安裝依賴後執行 `npm run build`，將 `dist/` 的內容部署到網站根目錄。
2. 在同一台主機的公開目錄外放置 `server/`、`shared/` 和 `package.json`。設定伺服器環境變數 `OPENWEATHER_API_KEY`，在這三者的共同目錄用 Node.js 24 啟動並持續執行天氣服務。

   ```sh
   node --input-type=module -e "import { createServer } from 'node:http'; import { weatherApi } from './server/weatherApi.ts'; createServer(weatherApi(process.env.OPENWEATHER_API_KEY)).listen(3000, '127.0.0.1')"
   ```

3. 啟用 HTTPS，將同源的 `GET /api/weather` 反向代理到 `http://127.0.0.1:3000/api/weather`，保留查詢參數。
