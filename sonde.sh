t(){ echo "$1 $(curl -s -m 15 -o /tmp/r -w '%{http_code} %{size_download}' "$2") $(head -c 90 /tmp/r | tr '\n' ' ')"; }
t binance-fapi 'https://fapi.binance.com/fapi/v1/klines?symbol=BTCUSDT&interval=1h&limit=2'
t binance-vision 'https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=1h&limit=2'
t okx 'https://www.okx.com/api/v5/market/candles?instId=BTC-USDT-SWAP&bar=1H&limit=2'
t okx-hist 'https://www.okx.com/api/v5/market/history-candles?instId=BTC-USDT-SWAP&bar=1H&limit=2'
t okx-fund 'https://www.okx.com/api/v5/public/funding-rate-history?instId=BTC-USDT-SWAP&limit=2'
t bybit 'https://api.bybit.com/v5/market/kline?category=linear&symbol=BTCUSDT&interval=60&limit=2'
node -v
