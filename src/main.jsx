import React from "react";
import ReactDOM from "react-dom/client";
import { PrivyProvider } from "@privy-io/react-auth";
import { base } from "viem/chains";
import App from "./App.jsx";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <PrivyProvider
      appId="cmxj9mrsn010u0hjieoluay9k"
      config={{
        loginMethods: ["email", "wallet", "twitter"],
        appearance: { theme: "dark", accentColor: "#ff8a32", walletChainType: "ethereum" },
        defaultChain: base,
        supportedChains: [base],
        embeddedWallets: { ethereum: { createOnLogin: "users-without-wallets" } }
      }}
    >
      <App />
    </PrivyProvider>
  </React.StrictMode>
);
