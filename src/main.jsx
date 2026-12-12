import React from "react";
import ReactDOM from "react-dom/client";
import { PrivyProvider } from "@privy-io/react-auth";
import { defineChain } from "viem";
import { base } from "viem/chains";
import App from "./App.jsx";
const robinhoodChain = defineChain({ id: 4663, name: "Robinhood Chain", nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: ["https://rpc.mainnet.chain.robinhood.com"] } }, blockExplorers: { default: { name: "Robinhood Explorer", url: "https://robinhoodchain.blockscout.com" } } });
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <PrivyProvider
      appId="cmxj9mrsn010u0hjieoluay9k"
      config={{
        loginMethods: ["email", "wallet", "twitter"],
        appearance: { theme: "dark", accentColor: "#ff8a32", walletChainType: "ethereum" },
        defaultChain: base,
        supportedChains: [base, robinhoodChain],
        embeddedWallets: { ethereum: { createOnLogin: "users-without-wallets" } }
      }}
    >
      <App />
    </PrivyProvider>
  </React.StrictMode>
);
