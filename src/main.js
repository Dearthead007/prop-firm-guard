import "./style.css";

import { createClientAdapter } from "@spotware-web-team/sdk-external-api";
import {
  handleConfirmEvent,
  registerEvent,
  getAccountInformation,
  getLightSymbolList,
  subscribeQuotes,
  quoteEvent
} from "@spotware-web-team/sdk";
import { take, tap } from "rxjs/operators";
import { createLogger } from "@veksa/logger";

document.querySelector("#app").innerHTML = `
  <div class="wrap">
    <div class="panel">
      <div class="titlebar">
        <div class="title">🛡 Prop Firm Guard — Live Dashboard</div>
        <div id="conn" class="conn">Connecting…</div>
      </div>

      <div class="grid3">
        <div class="card">
          <div class="label">Balance</div>
          <div id="bal" class="val">—</div>
        </div>
        <div class="card">
          <div class="label">Equity</div>
          <div id="eq" class="val">—</div>
        </div>
        <div class="card">
          <div class="label">Free Margin</div>
          <div id="fm" class="val">—</div>
        </div>
      </div>

      <div class="grid2">
        <div class="card">
          <div class="label">Live Quote</div>
          <div id="quote" class="val">—</div>
          <div id="qmeta" class="small">—</div>
        </div>
        <div class="card">
          <div class="label">Status</div>
          <div id="status" class="val">—</div>
          <div class="small">Open inside cTrader WebView Plugin for LIVE data.</div>
        </div>
      </div>
    </div>
  </div>
`;

const conn = document.getElementById("conn");
const bal = document.getElementById("bal");
const eq = document.getElementById("eq");
const fm = document.getElementById("fm");
const quote = document.getElementById("quote");
const qmeta = document.getElementById("qmeta");
const status = document.getElementById("status");

function setStatus(text, color) {
  status.textContent = text;
  status.style.color = color;
}

function safePick(p, names) {
  for (let i = 0; i < names.length; i++) {
    const k = names[i];
    if (p && p[k] != null) return p[k];
  }
  return "—";
}

try {
  const logger = createLogger(false);
  const adapter = createClientAdapter({ logger });

  // handshake
  handleConfirmEvent(adapter, {}).pipe(take(1)).subscribe();

  registerEvent(adapter).pipe(
    take(1),
    tap(() => {
      conn.textContent = "Connected ✅";
      setStatus("ACTIVE 🟢", "#7dff9b");

      // account info
      getAccountInformation(adapter, {}).pipe(take(1)).subscribe((res) => {
        const p = res?.payload || {};
        bal.textContent = String(safePick(p, ["balance", "Balance"]));
        eq.textContent  = String(safePick(p, ["equity", "Equity"]));
        fm.textContent  = String(safePick(p, ["freeMargin", "FreeMargin"]));
      });

      // subscribe quotes
      getLightSymbolList(adapter, {}).pipe(take(1)).subscribe((res) => {
        const payload = res?.payload || {};
        const symbols = payload.symbol || payload.symbols || [];
        const first = Array.isArray(symbols) && symbols.length ? symbols[0] : null;
        const symbolId = first ? (first.symbolId ?? first.id ?? first.symbol_id) : null;

        if (!symbolId) {
          setStatus("No symbols returned ⚠", "#ffd36e");
          return;
        }

        subscribeQuotes(adapter, { symbolId: [symbolId] }).pipe(take(1)).subscribe(() => {
          qmeta.textContent = "Subscribed symbolId: " + symbolId;
        });

        quoteEvent(adapter).subscribe((evt) => {
          const q = evt?.payload || {};
          const bid = q.bid ?? q.Bid;
          const ask = q.ask ?? q.Ask;
          if (bid != null && ask != null) quote.textContent = `${bid} / ${ask}`;
        });
      });
    })
  ).subscribe();

} catch (e) {
  conn.textContent = "Not connected ❌";
  setStatus("OPEN INSIDE cTRADER WEBVIEW 🔴", "#ff6b6b");
}