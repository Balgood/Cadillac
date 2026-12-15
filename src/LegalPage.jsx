import React from 'react';

const sections = [
  {
    id: 'terms',
    eyebrow: '01 / TERMS',
    title: 'Terms of Service',
    updated: 'Effective 15 December 2026',
    content: [
      ['Using Clanktune', 'Clanktune provides software interfaces for discovering music-related tokens, reading public blockchain data, connecting wallets, and initiating token launches on Base. By using the site, you agree to these terms and applicable United States federal and state laws. If you do not agree, do not use the service.'],
      ['United States law and venue', 'These terms are intended to be governed by and interpreted in accordance with the laws of the State of California and applicable United States federal law, without regard to conflict-of-law principles. Any court venue or county-specific forum must be confirmed by the operator and reviewed by counsel before publication; this draft does not designate a particular county or court. Nothing in this section waives consumer rights or protections that cannot lawfully be waived.'],
      ['Non-custodial wallet actions', 'Clanktune does not ask for, collect, or control your wallet seed phrase or private keys. Wallet connections and transaction approvals are handled by your wallet provider. You are responsible for checking the network, destination, token details, transaction data, gas costs, and all wallet prompts before signing.'],
      ['Blockchain transactions', 'Transactions submitted to a public blockchain may be irreversible. Network congestion, smart-contract behavior, third-party services, or user error may cause delays, failures, or permanent loss of digital assets. Clanktune cannot reverse, cancel, recover, or guarantee any blockchain transaction.'],
      ['No financial, legal, or tax advice', 'Token information, market data, analysis results, and interface content are provided for general informational purposes only. Nothing on Clanktune is an offer, solicitation, recommendation, or advice to buy, sell, hold, or launch any asset. Obtain independent professional advice where appropriate.'],
      ['User content and conduct', 'You are responsible for token names, symbols, descriptions, artwork, links, and other content you submit. You must have the rights and permissions needed to use that content. Do not submit unlawful, deceptive, infringing, malicious, or abusive material, impersonate others, manipulate markets, or use the service to violate sanctions or other applicable laws.'],
      ['Third-party services', 'Clanktune may connect to independent services including Privy, Clanker, Base, public RPC providers, Uniswap, ImageKit, and block explorers. Those services operate under their own terms, privacy notices, availability, and technical rules. Clanktune does not control or guarantee them.'],
      ['Availability and liability', 'The service is provided on an “as is” and “as available” basis to the extent permitted by law. Features, data sources, and integrations may change or become unavailable. To the maximum extent permitted by applicable law, Clanktune disclaims warranties and liability for indirect or consequential loss, lost profits, lost data, lost assets, or losses arising from third-party services or blockchain activity. Nothing here excludes liability that cannot lawfully be excluded.'],
      ['Changes and contact', 'We may update these terms as the product changes. The updated date will be shown on this page. Questions or legal notices can be sent through the official Clanktune account on X until a dedicated support address is published.']
    ]
  },
  {
    id: 'privacy',
    eyebrow: '02 / PRIVACY',
    title: 'Privacy Policy',
    updated: 'Effective 15 December 2026',
    content: [
      ['Information processed', 'When you connect or sign in, our authentication provider (Privy) may process account identifiers and authentication information needed to provide login and wallet functionality. If you connect a wallet, its public address and public blockchain activity may be visible to Clanktune and anyone using the relevant blockchain explorer.'],
      ['Content you submit', 'If you use launch or artwork features, information you enter—such as token name, ticker, description, social link, and artwork—may be sent to the relevant launch or image-hosting provider and may become public as part of token metadata or an onchain transaction. Do not upload private or confidential material.'],
      ['Service and technical data', 'Cloudflare and our infrastructure providers may process technical request data, such as IP address, browser/device information, timestamps, and security logs, to deliver, protect, and troubleshoot the website. Public blockchain data is not private and may remain permanently available on-chain.'],
      ['Why information is used', 'Information is used to authenticate users, connect wallets, operate requested features, process artwork uploads, submit transactions at your direction, prevent abuse, maintain security, and diagnose service issues. We do not sell personal information.'],
      ['United States privacy rights', 'California residents may have rights under the California Consumer Privacy Act, as amended by the California Privacy Rights Act (collectively, CCPA), if the operator and processing are within the law’s scope. These rights can include the right to know/access, delete, and correct certain personal information; opt out of sale or sharing; limit certain uses of sensitive personal information; and receive equal service when exercising privacy rights. These rights are subject to statutory definitions, exceptions, and applicability requirements. Other U.S. state or federal privacy laws may also apply depending on the operator and the user. Submit a privacy request through the contact channel below; identity verification may be required. We will respond as required by applicable law.'],
      ['Third-party providers', 'Depending on the feature you use, information may be processed by Privy, Cloudflare, Clanker, Base infrastructure or RPC providers, ImageKit, Uniswap, and blockchain explorers. Their own privacy policies govern their processing. Review those notices before using their services.'],
      ['Retention and deletion', 'We retain information only as needed for the purposes described above, subject to security, legal, and operational requirements. We cannot delete or alter public blockchain records. To ask about account-related information or make a privacy request, contact the project through its official X account; we may need to verify the request.'],
      ['Children and policy updates', 'Clanktune is not designed for children and should not be used by anyone who is not legally permitted to use the relevant services in their jurisdiction. We may update this policy as the product or applicable requirements change.']
    ]
  },
  {
    id: 'risks',
    eyebrow: '03 / RISK',
    title: 'Risk Disclosure',
    updated: 'Read before connecting a wallet or launching a token',
    content: [
      ['Digital asset risk', 'Crypto assets are highly volatile and speculative. You may lose some or all of the value you commit. Token prices, liquidity, market depth, and displayed data can change rapidly or be inaccurate, incomplete, delayed, or unavailable.'],
      ['Launch and smart-contract risk', 'Creating a token may involve protocol fees, network fees, taxes or trading parameters, third-party contracts, and permanent onchain publication. Smart contracts can contain bugs or behave unexpectedly. Clanktune does not guarantee a successful launch, a market, liquidity, exchange listing, or token value.'],
      ['Wallet and network risk', 'Always verify that your wallet is on the intended network (Base for the current Clanker launch flow), that the contract address and transaction details are correct, and that you understand the requested approvals. Never share a seed phrase or private key. Clanktune support will never need them.'],
      ['Third-party and market risk', 'Clanktune relies on independent providers and public data sources. They may be interrupted, compromised, changed, or discontinued. A token appearing in Discover or Analyze is not an endorsement, safety certification, audit, or recommendation.'],
      ['Your decision', 'Use only funds you can afford to lose. Do your own research and seek qualified financial, legal, and tax advice. You are solely responsible for your decisions and for complying with laws that apply to you.']
    ]
  }
];

export default function LegalPage() {
  return <main className="site-shell legal-page">
    <header className="legal-nav">
      <a className="legal-brand" href="/"><span>Clank<span>Tune</span></span></a>
      <nav><a href="/">Home</a><a href="#terms">Terms</a><a href="#privacy">Privacy</a><a href="#risks">Risks</a></nav>
    </header>
    <section className="legal-hero">
      <span className="legal-kicker">CLANKTUNE / TRANSPARENCY</span>
      <h1>Trust is part of<br/><em>the protocol.</em></h1>
      <p>Clear information about how Clanktune works, what it does not do, and the risks of interacting with onchain assets. These draft policies are prepared with a United States legal framework in mind.</p>
      <div className="legal-principles"><span>UNITED STATES LEGAL FRAMEWORK</span><span>NON-CUSTODIAL WALLET FLOW</span><span>PUBLIC ONCHAIN DATA</span><span>NO INVESTMENT ADVICE</span></div>
    </section>
    <nav className="legal-index" aria-label="Legal documents"><a href="#terms">Terms of Service</a><a href="#privacy">Privacy Policy</a><a href="#risks">Risk Disclosure</a></nav>
    {sections.map(section => <section className="legal-document" id={section.id} key={section.id}>
      <div className="legal-document-heading"><span>{section.eyebrow}</span><h2>{section.title}</h2><small>{section.updated}</small></div>
      <div className="legal-document-body">{section.content.map(([heading, body]) => <article key={heading}><h3>{heading}</h3><p>{body}</p></article>)}</div>
    </section>)}
    <section className="legal-contact"><span className="legal-kicker">UNITED STATES / LEGAL FRAMEWORK</span><p className="legal-state-note">California is the selected governing-law framework. The operator’s legal name, formation/registration status, principal business address, and court venue still need confirmation before publication. Selecting California law does not, by itself, establish that Clanktune is incorporated, registered, or physically located in California.</p><span className="legal-kicker">PROJECT CONTACT</span><h2>Questions about Clanktune?</h2><p>Reach the project through its official social account. Never send a seed phrase, private key, or wallet recovery code.</p><a href="https://x.com/ClankTune" target="_blank" rel="noreferrer">Official Clanktune on X</a></section>
    <footer className="legal-footer"><a href="/">Clank<span>Tune</span></a><span>Last updated · 15 December 2026</span><a href="/">Return to Clanktune</a></footer>
  </main>;
}
